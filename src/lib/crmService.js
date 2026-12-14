// frontend/src/lib/crmService.js
// Pulse30 CRM. The client list comes from Stripe through /api/admin/clients (subscriptions plus
// checkouts started and never paid). Board stage overrides for unpaid leads & local notes live
// in localStorage; subscription stages & notes sync directly into Stripe metadata.

const ADMIN_KEY_STORAGE = 'pulse30_admin_key'           // legacy: the raw key, this tab only
const ADMIN_SESSION_STORAGE = 'pulse30_admin_session'   // signed 7-day owner session {token, exp}
const BOARD_META_STORAGE = 'pulse30_crm_board_meta_v1'
const INVITES_HISTORY_STORAGE = 'pulse30_crm_invites_v1'

export const KANBAN_COLUMNS = [
  {
    id: 'unpaid',
    title: 'Abandonos / Leads',
    subtitle: 'Checkouts iniciados sem pagamento',
    accent: '#D97706',
    softBg: '#FFFBEB',
    border: '#FDE68A'
  },
  {
    id: 'contacted',
    title: 'Em Recuperação',
    subtitle: 'Em contacto via WhatsApp ou E-mail',
    accent: '#7C3AED',
    softBg: '#F5F3FF',
    border: '#DDD6FE'
  },
  {
    id: 'trial_active',
    title: 'Em Teste (1 €)',
    subtitle: 'Período experimental de 7 dias',
    accent: '#0284C7',
    softBg: '#F0F9FF',
    border: '#BAE6FD'
  },
  {
    id: 'subscribed',
    title: 'Assinantes Ativos',
    subtitle: 'Subscrições pagas ativas',
    accent: '#059669',
    softBg: '#ECFDF5',
    border: '#A7F3D0'
  },
  {
    id: 'cancelled',
    title: 'Cancelados / Risco',
    subtitle: 'Cancelados ou sem renovação',
    accent: '#DC2626',
    softBg: '#FEF2F2',
    border: '#FECACA'
  }
]

export function getAdminKey() {
  try { return sessionStorage.getItem(ADMIN_KEY_STORAGE) || '' } catch { return '' }
}
export function setAdminKey(key) {
  try { if (key) sessionStorage.setItem(ADMIN_KEY_STORAGE, key); else sessionStorage.removeItem(ADMIN_KEY_STORAGE) } catch { /* */ }
}

// Owner session: the CRM keeps the signed session (never the code itself) for 7 days on this device.
export function getAdminSession() {
  try {
    const s = JSON.parse(localStorage.getItem(ADMIN_SESSION_STORAGE) || 'null')
    if (s?.token && Number(s.exp) * 1000 > Date.now()) return s.token
  } catch { /* */ }
  return ''
}
export function setAdminSession(s) {
  try {
    if (s?.token) localStorage.setItem(ADMIN_SESSION_STORAGE, JSON.stringify({ token: s.token, exp: s.exp }))
    else localStorage.removeItem(ADMIN_SESSION_STORAGE)
  } catch { /* */ }
}
export const hasAdminAccess = () => !!(getAdminSession() || getAdminKey())
export function logoutAdmin() {
  setAdminSession(null)
  setAdminKey('')
}
function authHeaders() {
  const t = getAdminSession()
  if (t) return { Authorization: 'Bearer ' + t }
  const k = getAdminKey()
  return k ? { 'x-admin-key': k } : {}
}

export const PLAN_LABELS = {
  annual: { short: 'Anual · 39,90 €', long: 'Anual (39,90 €/ano)' },
  quarterly: { short: 'Trimestral · 24,90 €', long: 'Trimestral (24,90 €/3 meses)' },
  monthly: { short: 'Mensal · 9,90 €', long: 'Mensal (9,90 €/mês)' }
}
export const planLabel = (plan, kind = 'long') => (PLAN_LABELS[plan] || PLAN_LABELS.monthly)[kind]

export function getLocalBoardMeta() {
  try { return JSON.parse(localStorage.getItem(BOARD_META_STORAGE) || '{}') || {} } catch { return {} }
}
export function saveLocalBoardMeta(map) {
  try { localStorage.setItem(BOARD_META_STORAGE, JSON.stringify(map || {})) } catch { /* */ }
}

export function getSavedInvites() {
  try { return JSON.parse(localStorage.getItem(INVITES_HISTORY_STORAGE) || '[]') || [] } catch { return [] }
}
export function saveGeneratedInvite(inv) {
  const next = [inv, ...getSavedInvites()].slice(0, 20)
  try { localStorage.setItem(INVITES_HISTORY_STORAGE, JSON.stringify(next)) } catch { /* */ }
  return next
}

// Determines which Kanban column a client belongs in, honoring Stripe live state + CRM workflow stage.
export function resolveKanbanColumn(client, localMeta = {}) {
  const override = localMeta[client.id] || {}
  const stage = client.crm_stage || override.stage || ''
  if (stage === 'contacted' && (client.status === 'unpaid' || client.status === 'cancelled' || client.cancel_at_period_end)) {
    return 'contacted'
  }
  if (client.status === 'cancelled' || client.cancel_at_period_end) return 'cancelled'
  if (client.status === 'trial_active') return 'trial_active'
  if (client.status === 'subscribed') return 'subscribed'
  return 'unpaid'
}

async function adminCall(method, body) {
  let r
  try {
    r = await fetch('/api/admin/clients', {
      method,
      headers: { ...authHeaders(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    })
  } catch {
    const e = new Error('offline'); e.status = 0; throw e
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(data.error || 'HTTP ' + r.status); e.status = r.status; throw e }
  return data
}

// Throws {status: 401} when the admin key is missing or wrong — the CRM then asks for it.
export async function loadCRMClients() {
  const { clients } = await adminCall('GET')
  return clients
}

const act = async (client, action, extra = {}) => {
  if (!String(client.id).startsWith('sub_')) throw new Error('not_a_subscription')
  const { client: updated } = await adminCall('POST', { id: client.id, action, ...extra })
  return { ...client, ...updated }
}

// Undo a scheduled cancellation (the subscription keeps renewing).
export const resumeClientSubscription = client => act(client, 'resume')
// Schedules cancellation at the end of the current paid/trial period.
export const cancelClientAtPeriodEnd = client => act(client, 'cancel_at_end')
// Ends the subscription now: no more charges and no more access.
export const cancelClientNow = client => act(client, 'cancel_now')
// Switches annual ⇄ monthly from the next renewal (no proration).
export const changeClientPlan = (client, plan) => act(client, 'change_plan', { plan })
// Persists CRM pipeline stage ('contacted' | '') in Stripe metadata for subscriptions.
export const setClientStage = (client, stage) => act(client, 'set_stage', { stage })
// Persists CRM internal notes in Stripe metadata for subscriptions.
export const setClientNote = (client, note) => act(client, 'set_note', { note })
// Extends an active or trialing Stripe subscription by N free days (e.g. 15 or 30 = +1 free month).
export const grantClientFreeDays = (client, days = 30) => act(client, 'grant_free_days', { days })
// Applies a real Stripe Coupon discount (10..100%, 'once' | 'forever') or removes discount (0).
export const applyClientDiscount = (client, discountPct, duration = 'once') =>
  act(client, 'apply_discount', { discountPct, duration })
// Generates a signed VIP invite link (Stripe checkout w/ free days + optional coupon, or direct no-card pass).
// ---- Owner login (no session needed for these calls) ----
export const getLoginOptions = () => adminCall('POST', { action: 'login_options' })
export async function loginWithKey(key) {
  const d = await adminCall('POST', { action: 'login_key', key })
  setAdminSession(d)
  setAdminKey('')
  return d
}
// The owner's own free access to the app: returns a one-year VIP pass link to open on this device.
export async function getOwnerAccessUrl() {
  const { url } = await adminCall('POST', { action: 'owner_access' })
  return url
}

export async function createAdminInvite({ mode = 'checkout', days = 15, discountPct = 0, duration = 'once', label = '' }) {
  const { invite } = await adminCall('POST', { action: 'create_invite', mode, days, discountPct, duration, label })
  return invite
}

export const MESSAGE_TEMPLATES = {
  recovery_unpaid: {
    id: 'recovery_unpaid',
    label: 'Recuperar Checkout Não Pago / Abandono (1€)',
    badge: 'Alta Conversão',
    subject: 'O teu Desafio 30 Dias Pulse30 está à tua espera (Acesso 1€)',
    text: (client) =>
      `Olá ${client.name}! Reparei que deste o primeiro passo para começar o teu Desafio 30 Dias no Pulse30, mas o teu acesso experimental por 1,00€ ainda não foi ativado.\n\nO teu plano personalizado para ${client.goal === 'muscle' ? 'ganho de massa muscular' : client.goal === 'tone' ? 'tonificação e definição' : 'queima de gordura e secar a barriga'} já está calculado e pronto!\n\nPrecisas de ajuda para concluir ou tiveste alguma dúvida? Posso enviar-te o link direto de ativação imediata.`
  },
  reactivate_cancelled: {
    id: 'reactivate_cancelled',
    label: 'Reativação de Cliente Cancelado',
    badge: 'Retenção',
    subject: 'Como está o teu progresso? Temos novidades no Pulse30',
    text: (client) =>
      `Olá ${client.name}, tudo bem? Notei que pausaste o teu plano do Desafio 30 Dias. Sentiste alguma dificuldade ou dor nos treinos? O nosso Treinador com IA foi atualizado e agora substitui automaticamente qualquer exercício de impacto.\n\nSe quiseres retomar o teu foco, reativamos o teu acesso imediatamente. Como te sentes para voltar?`
  },
  welcome_support: {
    id: 'welcome_support',
    label: 'Boas-vindas & Suporte VIP',
    badge: 'Relacionamento',
    subject: 'Bem-vindo ao Pulse30: Desafio 30 Dias! O teu plano está ativo',
    text: (client) =>
      `Olá ${client.name}! Parabéns pela decisão de transformar o teu corpo nos próximos 30 dias com o Pulse30! O teu acesso está 100% ativo no teu smartphone.\n\nLembra-te: qualquer dúvida com as séries ou se precisares de adaptar os treinos com o Coach IA, basta enviar mensagem por aqui. Bom treino hoje!`
  },
  trial_ending: {
    id: 'trial_ending',
    label: 'Aviso de Renovação do Teste 1€',
    badge: 'Transparência',
    subject: 'O teu período de teste Pulse30 está a terminar',
    text: (client) =>
      `Olá ${client.name}! O teu período experimental de 7 dias por 1€ do Pulse30 está quase a concluir. Como têm corrido os teus treinos? Se quiseres manter o teu plano ativo com a cobrança ${client.plan_type === 'annual' ? 'anual promocional' : 'mensal'}, não precisas de fazer nada. Se precisares de qualquer ajuste, diz-me por aqui!`
  }
}

/**
 * Aggregates CRM KPIs and business metrics.
 */
export function computeCRMMetrics(clients) {
  let totalRevenue = 0
  let activeTrials = 0
  let activeSubscribed = 0
  let unpaidLeads = 0
  let cancelledCount = 0
  let mrr = 0

  clients.forEach(c => {
    totalRevenue += (c.amount_paid || 0)
    if (c.status === 'trial_active') {
      activeTrials++
    } else if (c.status === 'subscribed') {
      activeSubscribed++
      // MRR counts only paid, still-renewing subscriptions — trials haven't paid the plan yet
      // per month: annual ÷ 12, quarterly (billed every 3 months) ÷ 3, monthly as is
      if (!c.cancel_at_period_end) {
        const months = c.plan_type === 'annual' || c.billing_interval === 'year' ? 12 : c.plan_type === 'quarterly' ? 3 : 1
        const fallback = months === 12 ? 39.90 : months === 3 ? 24.90 : 9.90
        mrr += (c.recurring_amount || fallback) / months
      }
    } else if (c.status === 'unpaid') {
      unpaidLeads++
    } else if (c.status === 'cancelled') {
      cancelledCount++
    }
  })

  const totalClients = clients.length
  const payingClients = activeTrials + activeSubscribed
  const conversionRate = totalClients > 0 ? Math.round((payingClients / totalClients) * 100) : 0

  return {
    totalClients,
    activeTrials,
    activeSubscribed,
    unpaidLeads,
    cancelledCount,
    totalRevenue: +totalRevenue.toFixed(2),
    mrr: +mrr.toFixed(2),
    conversionRate
  }
}

/**
 * Formats WhatsApp URL with clean telephone number and encoded message.
 */
export function getWhatsAppUrl(phone, templateKey, client) {
  if (!phone) return ''
  const cleanPhone = phone.replace(/[^0-9]/g, '')
  const template = MESSAGE_TEMPLATES[templateKey] || MESSAGE_TEMPLATES.recovery_unpaid
  const text = template.text(client)
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
}

/**
 * Formats Email Mailto URL with subject and encoded body.
 */
export function getEmailUrl(email, templateKey, client) {
  if (!email) return ''
  const template = MESSAGE_TEMPLATES[templateKey] || MESSAGE_TEMPLATES.recovery_unpaid
  const subject = template.subject
  const body = template.text(client)
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/**
 * Exports client list to downloadable CSV.
 */
export function exportClientsToCSV(clients) {
  const headers = ['ID', 'Nome', 'Email', 'Telefone', 'Estado', 'Plano', 'Total Pago (€)', 'Data Registo', 'Próxima Cobrança', 'Notas']
  const rows = clients.map(c => [
    c.id,
    `"${(c.name || '').replace(/"/g, '""')}"`,
    c.email,
    c.phone || '',
    c.status,
    c.plan_type,
    (c.amount_paid || 0).toFixed(2),
    c.created_at ? c.created_at.slice(0, 10) : '',
    c.next_billing_date ? c.next_billing_date.slice(0, 10) : '',
    `"${(c.notes || '').replace(/"/g, '""')}"`
  ])

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', `pulse30_crm_clientes_${new Date().toISOString().slice(0, 10)}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
