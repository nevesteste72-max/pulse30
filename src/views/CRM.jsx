import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  UserCheck,
  CreditCard,
  DollarSign,
  Search,
  MessageSquare,
  Mail,
  Phone,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ExternalLink,
  Copy,
  Check,
  Download,
  RefreshCw,
  Lock,
  Unlock,
  Flame,
  Clock,
  TrendingUp,
  X,
  Send,
  GripVertical,
  Columns3,
  List,
  ArrowUpRight,
  Percent,
  StickyNote,
  Sparkles,
  Gift,
  Tag,
  LogOut
} from 'lucide-react'
import CRMLogin from '../components/CRMLogin.jsx'
import {
  KANBAN_COLUMNS,
  resolveKanbanColumn,
  getLocalBoardMeta,
  saveLocalBoardMeta,
  getSavedInvites,
  saveGeneratedInvite,
  loadCRMClients,
  hasAdminAccess,
  logoutAdmin,
  getOwnerAccessUrl,
  planLabel,
  resumeClientSubscription,
  cancelClientAtPeriodEnd,
  cancelClientNow,
  changeClientPlan,
  setClientStage,
  setClientNote,
  grantClientFreeDays,
  applyClientDiscount,
  createAdminInvite,
  computeCRMMetrics,
  MESSAGE_TEMPLATES,
  exportClientsToCSV
} from '../lib/crmService.js'

const GOAL_LABEL = {
  muscle: 'Hipertrofia & Massa',
  tone: 'Definição & Tom',
  mobility: 'Mobilidade & Postura',
  burn: 'Queima de Gordura'
}

const fmtEur = n => `${Number(n || 0).toFixed(2).replace('.', ',')} €`

function trialDaysRemaining(client) {
  if (client.status !== 'trial_active' || !client.trial_ends_at) return null
  const diff = new Date(client.trial_ends_at).getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

// Safari fallback light-dismiss on native <dialog closedby="any">
function bindDialogLightDismiss(dialog) {
  if (!dialog || ('closedBy' in HTMLDialogElement.prototype)) return () => {}
  let pressedOutside = false
  const outside = e => {
    const r = dialog.getBoundingClientRect()
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
  }
  const onDown = e => { pressedOutside = outside(e) }
  const onUp = e => { if (pressedOutside && outside(e)) dialog.close() }
  dialog.addEventListener('pointerdown', onDown)
  dialog.addEventListener('pointerup', onUp)
  return () => {
    dialog.removeEventListener('pointerdown', onDown)
    dialog.removeEventListener('pointerup', onUp)
  }
}

// 7 → "7 dias", 30 → "1 mês", 60 → "2 meses", 365 → "1 ano".
export function daysLabel(d) {
  if (d >= 365) return '1 ano'
  if (d >= 30 && d % 30 === 0) return d === 30 ? '1 mês' : `${d / 30} meses`
  return `${d} dias`
}
const INVITE_DAYS = [7, 15, 30, 60, 90, 180, 365]
const FREE_TIME_DAYS = [15, 30, 60, 90, 180, 365]

export default function CRM() {
  const navigate = useNavigate()

  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(() => hasAdminAccess())
  const [viewMode, setViewMode] = useState('kanban')   // 'kanban' | 'list'
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [planFilter, setPlanFilter] = useState('all')
  const [localMeta, setLocalMeta] = useState(() => getLocalBoardMeta())
  const [busyId, setBusyId] = useState('')

  // Modals (all backed by native <dialog>)
  const [msgModalClient, setMsgModalClient] = useState(null)
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('recovery_unpaid')
  const [customMsgText, setCustomMsgText] = useState('')
  const [customPhone, setCustomPhone] = useState('')

  const [detailClientId, setDetailClientId] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [confirmCancelClient, setConfirmCancelClient] = useState(null)

  // 1-Click Offer / Discount Modal for a specific client
  const [offerClientId, setOfferClientId] = useState(null)
  const [offerDuration, setOfferDuration] = useState('once')   // 'once' | 'forever'

  // VIP Invite Generator Modal (7 dias a 1 ano grátis, optional % discount, or No-Card VIP Pass)
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [invMode, setInvMode] = useState('checkout')           // 'checkout' | 'vip_pass'
  const [invDays, setInvDays] = useState(15)                   // one of INVITE_DAYS (7 dias … 1 ano)
  const [invDiscount, setInvDiscount] = useState(0)            // 0 | 20 | 30 | 50
  const [invDuration, setInvDuration] = useState('once')       // 'once' | 'forever'
  const [invLabel, setInvLabel] = useState('')
  const [invBusy, setInvBusy] = useState(false)
  const [latestInvite, setLatestInvite] = useState(null)
  const [savedInvites, setSavedInvites] = useState(() => getSavedInvites())
  const [copiedUrl, setCopiedUrl] = useState('')

  const msgDialogRef = useRef(null)
  const detailDialogRef = useRef(null)
  const confirmDialogRef = useRef(null)
  const offerDialogRef = useRef(null)
  const inviteDialogRef = useRef(null)

  // Live polite status region for drag/move screen-reader announcements
  const [liveStatus, setLiveStatus] = useState('')
  const announce = useCallback(msg => {
    setLiveStatus('')
    setTimeout(() => setLiveStatus(msg), 60)
  }, [])

  // Toast with optional quick action button
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const showToast = useCallback((text, opts = {}) => {
    clearTimeout(toastTimer.current)
    setToast({ text, ...opts })
    toastTimer.current = setTimeout(() => setToast(null), opts.actionLabel ? 6500 : 3800)
  }, [])

  // Owner login: the owner's code (ADMIN_KEY) gives a 7-day session on this device (CRMLogin)
  const [needsKey, setNeedsKey] = useState(() => !hasAdminAccess())
  const [loginError, setLoginError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [ownerBusy, setOwnerBusy] = useState(false)
  const signOut = useCallback((why = '') => {
    logoutAdmin()
    setClients([])
    setLoginError(why)
    setNeedsKey(true)
  }, [])

  const reload = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setClients(await loadCRMClients())
      setNeedsKey(false)
      return true
    } catch (e) {
      if (e.status === 401) {
        signOut('A sessão terminou. Entra outra vez.')
      } else if (e.message === 'admin_not_configured') {
        setLoadError('Falta configurar ADMIN_KEY na Vercel.')
      } else if (e.message === 'payments_not_configured') {
        setLoadError('Falta configurar STRIPE_SECRET_KEY na Vercel.')
      } else {
        setLoadError('Não foi possível carregar os clientes. Tenta outra vez.')
      }
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!needsKey) reload() }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  // The owner's own free access: opens a one-year VIP pass on this device.
  const openOwnerApp = async () => {
    setOwnerBusy(true)
    try {
      window.location.href = await getOwnerAccessUrl()
    } catch (e) {
      if (e.status === 401) signOut('A sessão terminou. Entra outra vez.')
      else showToast('Não deu para abrir o teu acesso. Tenta outra vez.')
      setOwnerBusy(false)
    }
  }

  // Sync native <dialog> elements
  const detailClient = useMemo(() => clients.find(c => c.id === detailClientId) || null, [clients, detailClientId])
  const offerClient = useMemo(() => clients.find(c => c.id === offerClientId) || null, [clients, offerClientId])

  useEffect(() => {
    const dlg = msgDialogRef.current
    if (!dlg) return
    const unbind = bindDialogLightDismiss(dlg)
    if (msgModalClient && !dlg.open) dlg.showModal()
    else if (!msgModalClient && dlg.open) dlg.close()
    return unbind
  }, [msgModalClient])

  useEffect(() => {
    const dlg = detailDialogRef.current
    if (!dlg) return
    const unbind = bindDialogLightDismiss(dlg)
    if (detailClient && !dlg.open) {
      setNoteDraft(detailClient.notes || localMeta[detailClient.id]?.note || '')
      dlg.showModal()
    } else if (!detailClient && dlg.open) dlg.close()
    return unbind
  }, [detailClient, localMeta])

  useEffect(() => {
    const dlg = confirmDialogRef.current
    if (!dlg) return
    const unbind = bindDialogLightDismiss(dlg)
    if (confirmCancelClient && !dlg.open) dlg.showModal()
    else if (!confirmCancelClient && dlg.open) dlg.close()
    return unbind
  }, [confirmCancelClient])

  useEffect(() => {
    const dlg = offerDialogRef.current
    if (!dlg) return
    const unbind = bindDialogLightDismiss(dlg)
    if (offerClient && !dlg.open) dlg.showModal()
    else if (!offerClient && dlg.open) dlg.close()
    return unbind
  }, [offerClient])

  useEffect(() => {
    const dlg = inviteDialogRef.current
    if (!dlg) return
    const unbind = bindDialogLightDismiss(dlg)
    if (inviteModalOpen && !dlg.open) dlg.showModal()
    else if (!inviteModalOpen && dlg.open) dlg.close()
    return unbind
  }, [inviteModalOpen])

  // Pointer drag-and-drop state
  const [dragState, setDragState] = useState(null)
  const dragRef = useRef(null)
  dragRef.current = dragState

  const clearDrag = useCallback((announceCancel = false) => {
    const cur = dragRef.current
    if (cur?.handleEl && cur.pointerId != null) {
      try {
        if (cur.handleEl.hasPointerCapture?.(cur.pointerId)) cur.handleEl.releasePointerCapture(cur.pointerId)
      } catch { /* ignore */ }
    }
    document.documentElement.classList.remove('crm-is-dragging')
    setDragState(null)
    if (announceCancel) announce('Movimento cancelado.')
  }, [announce])

  useEffect(() => () => { document.documentElement.classList.remove('crm-is-dragging') }, [])

  const metrics = useMemo(() => computeCRMMetrics(clients), [clients])

  const updateLocalMeta = useCallback((clientId, patch) => {
    setLocalMeta(prev => {
      const next = { ...prev, [clientId]: { ...(prev[clientId] || {}), ...patch } }
      saveLocalBoardMeta(next)
      return next
    })
  }, [])

  const enrichedClients = useMemo(() => {
    return clients.map(c => {
      const lm = localMeta[c.id] || {}
      return {
        ...c,
        notes: c.notes || lm.note || '',
        kanbanCol: resolveKanbanColumn(c, localMeta)
      }
    })
  }, [clients, localMeta])

  const filteredClients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return enrichedClients.filter(c => {
      const matchesSearch =
        !q ||
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.id && c.id.toLowerCase().includes(q))
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'contacted'
            ? c.kanbanCol === 'contacted'
            : c.status === statusFilter
      const matchesPlan = planFilter === 'all' || c.plan_type === planFilter
      return matchesSearch && matchesStatus && matchesPlan
    })
  }, [enrichedClients, searchQuery, statusFilter, planFilter])

  const groupedColumns = useMemo(() => {
    const map = Object.fromEntries(KANBAN_COLUMNS.map(col => [col.id, []]))
    filteredClients.forEach(c => {
      if (map[c.kanbanCol]) map[c.kanbanCol].push(c)
      else map.unpaid.push(c)
    })
    return map
  }, [filteredClients])

  // Stripe mutation runner
  const runAction = useCallback(async (client, fn, okMsg) => {
    setBusyId(client.id)
    try {
      const updated = await fn()
      setClients(prev => prev.map(c => c.id === client.id ? updated : c))
      showToast(okMsg)
      announce(okMsg)
      return updated
    } catch (e) {
      if (e.status === 401) signOut('A sessão terminou. Entra outra vez.')
      showToast('Erro: a ação não foi aplicada na Stripe.')
      return null
    } finally {
      setBusyId('')
    }
  }, [showToast, announce])

  const openMessageModal = useCallback((client, customTextOverride = '') => {
    setMsgModalClient(client)
    let defaultKey = 'recovery_unpaid'
    if (client.status === 'cancelled' || client.cancel_at_period_end) defaultKey = 'reactivate_cancelled'
    else if (client.status === 'subscribed') defaultKey = 'welcome_support'
    else if (client.status === 'trial_active') defaultKey = 'trial_ending'
    setSelectedTemplateKey(defaultKey)
    setCustomMsgText(customTextOverride || MESSAGE_TEMPLATES[defaultKey].text(client))
    setCustomPhone(client.phone || '')
  }, [])

  // 1-click recovery VIP link generator directly from an unpaid/cancelled lead card!
  const handleSendLeadVipInvite = useCallback(async (client, days = 15) => {
    setBusyId(client.id)
    try {
      const inv = await createAdminInvite({
        mode: 'checkout',
        days,
        discountPct: 0,
        label: `Recuperação ${client.name}`
      })
      setSavedInvites(saveGeneratedInvite(inv))
      updateLocalMeta(client.id, { stage: 'contacted' })
      const text = `Olá ${client.name}! Consegui libertar um convite especial Pulse30 para ti: ${days} dias totalmente grátis (0,00 € hoje) para experimentares o teu plano personalizado de 30 dias em casa.\n\nAtiva o teu acesso aqui: ${inv.url}`
      openMessageModal(client, text)
      showToast(`Link VIP de ${daysLabel(days)} grátis criado para ${client.name}!`)
    } catch (e) {
      if (e.status === 401) signOut('A sessão terminou. Entra outra vez.')
      showToast('Não foi possível gerar o convite agora.')
    } finally {
      setBusyId('')
    }
  }, [openMessageModal, showToast, updateLocalMeta])

  // Generate VIP invite inside modal
  const handleGenerateInvite = async e => {
    e.preventDefault()
    setInvBusy(true)
    try {
      const inv = await createAdminInvite({
        mode: invMode,
        days: invDays,
        discountPct: invMode === 'vip_pass' ? 0 : invDiscount,
        duration: invDuration,
        label: invLabel.trim()
      })
      setLatestInvite(inv)
      setSavedInvites(saveGeneratedInvite(inv))
      setInvLabel('')
      showToast('Link VIP gerado com sucesso!')
    } catch (err) {
      if (err.status === 401) { setInviteModalOpen(false); signOut('A sessão terminou. Entra outra vez.') }
      showToast('Erro ao gerar link VIP.')
    } finally {
      setInvBusy(false)
    }
  }

  const copyLink = url => {
    navigator.clipboard?.writeText(url)
    setCopiedUrl(url)
    showToast('Link copiado para a área de transferência!')
    setTimeout(() => setCopiedUrl(''), 2500)
  }

  const shareInviteWhatsApp = inv => {
    const benefit = inv.mode === 'vip_pass'
      ? `um Passe VIP de ${daysLabel(inv.trialDays)} totalmente grátis (sem precisar de cartão)`
      : `${daysLabel(inv.trialDays)} grátis (0,00 € hoje)${inv.discountPct > 0 ? ` + ${inv.discountPct}% de desconto` : ''}`
    const msg = `Olá! Tenho um convite exclusivo para o Pulse30 (Desafio 30 Dias em casa): ${benefit}.\n\nAbre aqui para começar o teu plano personalizado: ${inv.url}`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener')
  }

  // 1-Click Free Month / Free Days & Stripe Discounts
  const handleGrantFreeDays = (client, days = 30) =>
    runAction(
      client,
      () => grantClientFreeDays(client, days),
      `+${daysLabel(days)} grátis aplicados a ${client.name} na Stripe!`
    )

  const handleApplyDiscount = (client, pct, duration = 'once') =>
    runAction(
      client,
      () => applyClientDiscount(client, pct, duration),
      pct > 0
        ? `Desconto de ${pct}% (${duration === 'forever' ? 'vitalício' : 'próxima fatura'}) aplicado a ${client.name}!`
        : `Desconto removido de ${client.name}.`
    )

  // Kanban column transition engine
  const moveClientToColumn = useCallback(async (client, targetCol) => {
    const currentCol = resolveKanbanColumn(client, localMeta)
    if (!targetCol || targetCol === currentCol) return

    const colObj = KANBAN_COLUMNS.find(c => c.id === targetCol)

    if (targetCol === 'contacted') {
      if (client.status === 'subscribed' && !client.cancel_at_period_end) {
        showToast(`${client.name} já tem subscrição ativa paga.`, {
          actionLabel: 'Enviar Mensagem',
          onAction: () => openMessageModal(client)
        })
        return
      }
      if (client.status === 'trial_active' && !client.cancel_at_period_end) {
        showToast(`${client.name} está em teste ativo.`, {
          actionLabel: 'Abrir WhatsApp',
          onAction: () => openMessageModal(client)
        })
        return
      }
      updateLocalMeta(client.id, { stage: 'contacted' })
      if (!client.lead && String(client.id).startsWith('sub_')) {
        await runAction(client, () => setClientStage(client, 'contacted'), `${client.name} movido para Em Recuperação.`)
      } else {
        showToast(`${client.name} movido para Em Recuperação.`, {
          actionLabel: 'Enviar 15d Grátis',
          onAction: () => handleSendLeadVipInvite(client, 15)
        })
        announce(`${client.name} movido para ${colObj?.title}.`)
      }
      return
    }

    if (targetCol === 'unpaid') {
      if (client.status !== 'unpaid') {
        showToast('Só checkouts não pagos pertencem à coluna Abandonos / Leads.')
        return
      }
      updateLocalMeta(client.id, { stage: '' })
      showToast(`${client.name} voltou para Abandonos / Leads.`)
      announce(`${client.name} movido para Abandonos / Leads.`)
      return
    }

    if (targetCol === 'cancelled') {
      if (client.lead || client.status === 'unpaid') {
        showToast(`${client.name} ainda não tem subscrição paga para cancelar.`)
        return
      }
      if (client.status === 'cancelled' || client.cancel_at_period_end) {
        updateLocalMeta(client.id, { stage: '' })
        if (client.crm_stage === 'contacted') {
          await runAction(client, () => setClientStage(client, ''), `${client.name} movido para Cancelados.`)
        } else {
          showToast(`${client.name} movido para Cancelados.`)
        }
        return
      }
      setConfirmCancelClient(client)
      return
    }

    if (targetCol === 'trial_active' || targetCol === 'subscribed') {
      if (client.lead || client.status === 'unpaid') {
        showToast(`Para ativar ${client.name}, envia um link VIP grátis ou de checkout.`, {
          actionLabel: 'Enviar 15d Grátis',
          onAction: () => handleSendLeadVipInvite(client, 15)
        })
        return
      }
      if (client.status === 'cancelled') {
        showToast(`Subscrição encerrada na Stripe. Envia convite VIP para reativar.`, {
          actionLabel: 'Enviar 15d Grátis',
          onAction: () => handleSendLeadVipInvite(client, 15)
        })
        return
      }
      if (client.cancel_at_period_end) {
        updateLocalMeta(client.id, { stage: '' })
        await runAction(client, () => resumeClientSubscription(client), `Renovação de ${client.name} reativada na Stripe!`)
        return
      }
      showToast(`O estado "${colObj?.title}" é atualizado automaticamente pela Stripe.`)
    }
  }, [localMeta, updateLocalMeta, runAction, showToast, openMessageModal, handleSendLeadVipInvite, announce])

  // Pointer drag handlers
  const startPointerDrag = useCallback((e, client) => {
    if (e.button !== 0 || dragRef.current) return
    e.preventDefault()
    e.stopPropagation()
    const handleEl = e.currentTarget
    try { handleEl.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    document.documentElement.classList.add('crm-is-dragging')
    setDragState({
      clientId: client.id,
      fromCol: client.kanbanCol,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      overCol: client.kanbanCol,
      handleEl
    })
  }, [])

  useEffect(() => {
    if (!dragState) return
    const onMove = e => {
      const cur = dragRef.current
      if (!cur || e.pointerId !== cur.pointerId) return
      const dx = e.clientX - cur.startX
      const dy = e.clientY - cur.startY
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      const colEl = hit?.closest?.('[data-kanban-col]')
      const overCol = colEl?.getAttribute('data-kanban-col') || cur.overCol
      setDragState(prev => (prev ? { ...prev, dx, dy, overCol } : null))
    }
    const onEnd = e => {
      const cur = dragRef.current
      if (!cur || e.pointerId !== cur.pointerId) return
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      const colEl = hit?.closest?.('[data-kanban-col]')
      const dropCol = colEl?.getAttribute('data-kanban-col') || cur.overCol
      const movedClient = enrichedClients.find(c => c.id === cur.clientId)
      clearDrag(false)
      if (movedClient && dropCol && dropCol !== cur.fromCol) {
        moveClientToColumn(movedClient, dropCol)
      }
    }
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault()
        clearDrag(true)
      }
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onEnd)
    document.addEventListener('pointercancel', onEnd)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onEnd)
      document.removeEventListener('pointercancel', onEnd)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [dragState !== null, enrichedClients, clearDrag, moveClientToColumn])   // eslint-disable-line react-hooks/exhaustive-deps

  const handleResume = client =>
    runAction(client, () => resumeClientSubscription(client), `Renovação reativada para ${client.name}.`)

  const handleChangePlan = (client, newPlan) =>
    runAction(
      client,
      () => changeClientPlan(client, newPlan),
      `Plano de ${client.name} atualizado para ${planLabel(newPlan)}.`
    )

  const handleSaveNote = async () => {
    if (!detailClient) return
    const trimmed = noteDraft.trim()
    updateLocalMeta(detailClient.id, { note: trimmed })
    if (!detailClient.lead && String(detailClient.id).startsWith('sub_')) {
      await runAction(detailClient, () => setClientNote(detailClient, trimmed), 'Nota guardada na Stripe.')
    } else {
      showToast('Nota guardada neste dispositivo.')
    }
  }

  const handleTemplateSelect = key => {
    setSelectedTemplateKey(key)
    if (msgModalClient) setCustomMsgText(MESSAGE_TEMPLATES[key].text(msgModalClient))
  }

  const handleOpenWhatsApp = () => {
    if (!customPhone) {
      showToast('Introduz o número com indicativo (ex.: +351 912 345 678).')
      return
    }
    const clean = customPhone.replace(/[^0-9]/g, '')
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(customMsgText)}`, '_blank', 'noopener')
  }

  const handleOpenEmail = () => {
    if (!msgModalClient?.email) return
    const tmpl = MESSAGE_TEMPLATES[selectedTemplateKey] || MESSAGE_TEMPLATES.recovery_unpaid
    window.location.href = `mailto:${encodeURIComponent(msgModalClient.email)}?subject=${encodeURIComponent(tmpl.subject)}&body=${encodeURIComponent(customMsgText)}`
  }

  const handleCopyText = () => {
    navigator.clipboard?.writeText(customMsgText)
    showToast('Mensagem copiada para a área de transferência.')
  }

  const handleRefresh = async () => {
    if (await reload()) showToast('Pipeline sincronizado com a Stripe.')
  }

  if (needsKey) {
    return <CRMLogin initialError={loginError} onLoggedIn={() => { setLoginError(''); setNeedsKey(false); reload() }} />
  }

  return (
    <div className={`crm-root-view vfade ${viewMode === 'kanban' ? 'is-kanban' : ''}`}>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{liveStatus}</div>

      {toast && (
        <div className="crm-toast-banner vfade" role="status">
          <span>{toast.text}</span>
          {toast.actionLabel && toast.onAction && (
            <button type="button" className="crm-toast-action" onClick={() => { const fn = toast.onAction; setToast(null); fn() }}>
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}

      {loadError && (
        <div className="crm-toast-banner vfade" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>{loadError}</div>
      )}

      {/* Top Header Bar */}
      <header className="crm-header">
        <div className="crm-brand-group">
          <div className="crm-logo-pill">
            <span className="live-dot" />
            <span className="brand-title">PULSE30 CRM</span>
            <span className="crm-admin-badge">KANBAN LIVE</span>
          </div>
          <p className="crm-header-sub">
            Clientes da Stripe · convites grátis até 1 ano, descontos e mensagens por WhatsApp
          </p>
        </div>

        <div className="crm-header-actions">
          <button
            type="button"
            className="crm-btn vip-invite"
            onClick={() => { setLatestInvite(null); setInviteModalOpen(true) }}
          >
            <Gift size={15} /> Convidar VIP (Grátis / Desconto)
          </button>

          <div className="crm-view-toggle" role="group" aria-label="Modo de visualização">
            <button
              type="button"
              className={`crm-toggle-btn ${viewMode === 'kanban' ? 'active' : ''}`}
              onClick={() => setViewMode('kanban')}
              aria-pressed={viewMode === 'kanban'}
            >
              <Columns3 size={14} /> Kanban
            </button>
            <button
              type="button"
              className={`crm-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
            >
              <List size={14} /> Lista
            </button>
          </div>

          <button type="button" className="crm-btn secondary" onClick={openOwnerApp} disabled={ownerBusy}
            title="Abre a app com o teu acesso grátis de dono (1 ano) neste aparelho">
            <Flame size={14} color="#059669" /> {ownerBusy ? 'A abrir…' : 'Entrar na app'}
          </button>
          <button type="button" className="crm-btn secondary" onClick={() => navigate('/quiz')}>
            <ExternalLink size={14} /> Funil
          </button>
          <button type="button" className="crm-btn secondary" onClick={handleRefresh} aria-label="Atualizar dados da Stripe" title="Sincronizar Stripe">
            <RefreshCw size={14} className={loading ? 'spinning' : ''} />
          </button>
          <button type="button" className="crm-btn secondary" onClick={() => exportClientsToCSV(clients)}>
            <Download size={14} /> CSV
          </button>
          <button type="button" className="crm-btn secondary" onClick={() => signOut('')} aria-label="Sair do CRM" title="Sair do CRM neste aparelho">
            <LogOut size={14} /> Sair
          </button>
        </div>
      </header>

      {/* KPI Metrics Dashboard Cards */}
      <section className="crm-metrics-grid" aria-label="Indicadores do CRM">
        <div className="crm-metric-card highlight-blue">
          <div className="metric-header">
            <span>Receita Total</span>
            <DollarSign size={16} className="metric-icon" />
          </div>
          <div className="metric-value">{fmtEur(metrics.totalRevenue)}</div>
          <div className="metric-meta">
            <TrendingUp size={12} color="#059669" /> Faturado na Stripe
          </div>
        </div>

        <div className="crm-metric-card">
          <div className="metric-header">
            <span>MRR Ativo</span>
            <CreditCard size={16} className="metric-icon" />
          </div>
          <div className="metric-value">{fmtEur(metrics.mrr)}<small>/mês</small></div>
          <div className="metric-meta">Recorrente a renovar</div>
        </div>

        <div className="crm-metric-card">
          <div className="metric-header">
            <span>Conversão</span>
            <Percent size={16} className="metric-icon" />
          </div>
          <div className="metric-value" style={{ color: '#059669' }}>{metrics.conversionRate}%</div>
          <div className="metric-meta">{metrics.activeTrials + metrics.activeSubscribed} de {metrics.totalClients} leads</div>
        </div>

        <div className="crm-metric-card">
          <div className="metric-header">
            <span>Em Teste</span>
            <Clock size={16} className="metric-icon" />
          </div>
          <div className="metric-value" style={{ color: '#0284C7' }}>{metrics.activeTrials}</div>
          <div className="metric-meta">Período grátis ou de 1 €</div>
        </div>

        <div className="crm-metric-card">
          <div className="metric-header">
            <span>Assinantes</span>
            <UserCheck size={16} className="metric-icon" />
          </div>
          <div className="metric-value" style={{ color: '#059669' }}>{metrics.activeSubscribed}</div>
          <div className="metric-meta">Plano pago ativo</div>
        </div>

        <div className="crm-metric-card highlight-orange">
          <div className="metric-header">
            <span>Abandonos</span>
            <AlertCircle size={16} className="metric-icon" />
          </div>
          <div className="metric-value" style={{ color: '#D97706' }}>{metrics.unpaidLeads}</div>
          <div className="metric-meta">Prontos para recuperar</div>
        </div>
      </section>

      {/* Search & Filters Toolbar */}
      <section className="crm-filter-section">
        <div className="crm-search-box">
          <Search size={16} color="#64748B" />
          <input
            type="search"
            placeholder="Pesquisar por nome, email, telefone ou ID Stripe…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="Pesquisar clientes"
          />
          {searchQuery && (
            <button type="button" className="btn-clear-search" onClick={() => setSearchQuery('')} aria-label="Limpar pesquisa">
              <X size={14} />
            </button>
          )}
        </div>

        {viewMode === 'list' && (
          <div className="crm-status-chips">
            <button type="button" className={`chip-btn ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
              Todos ({clients.length})
            </button>
            <button type="button" className={`chip-btn chip-warning ${statusFilter === 'unpaid' ? 'active' : ''}`} onClick={() => setStatusFilter('unpaid')}>
              Abandonos ({metrics.unpaidLeads})
            </button>
            <button type="button" className={`chip-btn ${statusFilter === 'contacted' ? 'active' : ''}`} onClick={() => setStatusFilter('contacted')}>
              Em Recuperação ({groupedColumns.contacted.length})
            </button>
            <button type="button" className={`chip-btn ${statusFilter === 'trial_active' ? 'active' : ''}`} onClick={() => setStatusFilter('trial_active')}>
              Em Teste ({metrics.activeTrials})
            </button>
            <button type="button" className={`chip-btn ${statusFilter === 'subscribed' ? 'active' : ''}`} onClick={() => setStatusFilter('subscribed')}>
              Ativos ({metrics.activeSubscribed})
            </button>
            <button type="button" className={`chip-btn ${statusFilter === 'cancelled' ? 'active' : ''}`} onClick={() => setStatusFilter('cancelled')}>
              Cancelados ({metrics.cancelledCount})
            </button>
          </div>
        )}

        <div className="crm-plan-select-wrap" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            value={planFilter}
            onChange={e => setPlanFilter(e.target.value)}
            className="crm-plan-dropdown"
            aria-label="Filtrar por plano"
          >
            <option value="all">Todos os Planos</option>
            <option value="annual">Plano Anual (39,90 €)</option>
            <option value="quarterly">Plano Trimestral (24,90 €)</option>
            <option value="monthly">Plano Mensal (9,90 €)</option>
          </select>
        </div>
      </section>

      {/* ================= VIEW 1: DRAG-AND-DROP KANBAN BOARD ================= */}
      {viewMode === 'kanban' ? (
        <>
          {clients.length === 0 && !loading && (
            <div className="crm-sync-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={18} color="#059669" />
                <div>
                  <strong>Stripe ligada em tempo real — 0 clientes registados ainda.</strong>
                  <span> Podes já gerar um convite VIP de 15 dias ou 1 mês grátis para enviar no WhatsApp, ou testar o checkout no funil.</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="crm-btn vip-invite" onClick={() => { setLatestInvite(null); setInviteModalOpen(true) }}>
                  <Gift size={14} /> Criar Convite VIP Grátis
                </button>
                <button type="button" className="crm-btn secondary" onClick={() => navigate('/quiz')}>
                  Abrir Funil <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          )}

          <section className="crm-kanban-board" aria-label="Quadro Kanban de Clientes">
            {KANBAN_COLUMNS.map(col => {
              const colClients = groupedColumns[col.id] || []
              const colValue = colClients.reduce((sum, c) => sum + (c.amount_paid || c.recurring_amount || 0), 0)
              const isDropTarget = dragState && dragState.overCol === col.id && dragState.fromCol !== col.id

              return (
                <div
                  key={col.id}
                  data-kanban-col={col.id}
                  data-drop-target={isDropTarget ? 'true' : undefined}
                  className={`crm-kcol ${isDropTarget ? 'is-drop-target' : ''}`}
                  style={{ '--col-accent': col.accent, '--col-soft': col.softBg, '--col-border': col.border }}
                >
                  <header className="crm-kcol-header">
                    <div className="crm-kcol-title-row">
                      <span className="crm-kcol-dot" />
                      <h2 className="crm-kcol-title">{col.title}</h2>
                      <span className="crm-kcol-count">{colClients.length}</span>
                    </div>
                    <div className="crm-kcol-meta">
                      <span>{col.subtitle}</span>
                      {colClients.length > 0 && (
                        <strong className="crm-kcol-sum">{fmtEur(colValue)}</strong>
                      )}
                    </div>
                  </header>

                  <div className="crm-kcol-body">
                    {colClients.length === 0 ? (
                      <div className="crm-kcol-empty">
                        <span>{isDropTarget ? 'Larga aqui para mover' : 'Sem clientes nesta fase'}</span>
                      </div>
                    ) : (
                      colClients.map(client => {
                        const isDragging = dragState?.clientId === client.id
                        const daysLeft = trialDaysRemaining(client)
                        const isBusy = busyId === client.id
                        const canGiftOrDiscount = !client.lead && client.status !== 'cancelled'

                        return (
                          <article
                            key={client.id}
                            className={`crm-kcard ${isDragging ? 'is-dragging' : ''} ${isBusy ? 'is-busy' : ''}`}
                            style={
                              isDragging
                                ? {
                                    transform: `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.02)`,
                                    position: 'relative',
                                    zIndex: 40,
                                    pointerEvents: 'none'
                                  }
                                : undefined
                            }
                          >
                            <header className="crm-kcard-top">
                              <button
                                type="button"
                                className="crm-drag-handle"
                                onPointerDown={e => startPointerDrag(e, client)}
                                aria-label={`Arrastar ${client.name} para outra coluna`}
                                title="Arrastar para outra coluna"
                              >
                                <GripVertical size={15} />
                              </button>

                              <button
                                type="button"
                                className="crm-kcard-identity"
                                onClick={() => setDetailClientId(client.id)}
                                title="Abrir detalhes do cliente"
                              >
                                <div className="crm-kcard-avatar">{(client.name || 'C').slice(0, 2).toUpperCase()}</div>
                                <div className="crm-kcard-name-wrap">
                                  <strong className="crm-kcard-name">{client.name}</strong>
                                  <span className="crm-kcard-email">{client.email}</span>
                                </div>
                              </button>
                            </header>

                            <div className="crm-kcard-tags">
                              <span className={`crm-kplan-tag ${client.plan_type}`}>
                                {planLabel(client.plan_type, 'short')}
                              </span>
                              {daysLeft !== null && (
                                <span className="crm-ktrial-tag">
                                  <Clock size={11} /> {daysLeft}d teste
                                </span>
                              )}
                              {client.discount?.percent_off && (
                                <span className="crm-kdisc-tag">
                                  <Tag size={10} /> {client.discount.percent_off}% OFF
                                </span>
                              )}
                              {client.referrals_count > 0 && (
                                <span className="crm-kref-tag">
                                  <Users size={10} /> {client.referrals_count} convite{client.referrals_count > 1 ? 's' : ''}
                                </span>
                              )}
                              {client.cancel_at_period_end && (
                                <span className="crm-krisk-tag">Sem renovação</span>
                              )}
                            </div>

                            <div className="crm-kcard-stats">
                              <div>
                                <small>Pago</small>
                                <strong>{fmtEur(client.amount_paid || 0)}</strong>
                              </div>
                              <div>
                                <small>Objetivo</small>
                                <strong>{GOAL_LABEL[client.goal] || 'Queima'}</strong>
                              </div>
                            </div>

                            {client.notes && (
                              <p className="crm-kcard-note">
                                <StickyNote size={11} /> <span>{client.notes}</span>
                              </p>
                            )}

                            {/* Visible 1-Click Perk Bar right inside every card */}
                            <div className="crm-kcard-perks">
                              {canGiftOrDiscount ? (
                                <>
                                  <button
                                    type="button"
                                    className="crm-perk-btn gift"
                                    disabled={isBusy}
                                    onClick={() => handleGrantFreeDays(client, 30)}
                                    title="Adiar próxima cobrança +30 dias na Stripe"
                                  >
                                    <Gift size={12} /> +1 Mês Grátis
                                  </button>
                                  <button
                                    type="button"
                                    className="crm-perk-btn disc"
                                    disabled={isBusy}
                                    onClick={() => setOfferClientId(client.id)}
                                    title="Aplicar desconto ou +15 dias grátis na Stripe"
                                  >
                                    <Tag size={12} /> Desconto
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="crm-perk-btn gift full"
                                  disabled={isBusy}
                                  onClick={() => handleSendLeadVipInvite(client, 15)}
                                  title="Gerar link de 15 dias grátis (0 € hoje) e abrir WhatsApp"
                                >
                                  <Gift size={12} /> Enviar Convite 15d Grátis
                                </button>
                              )}
                            </div>

                            <footer className="crm-kcard-footer">
                              <button
                                type="button"
                                className="crm-kcard-btn primary"
                                onClick={() => openMessageModal(client)}
                              >
                                <MessageSquare size={12} /> Mensagem
                              </button>

                              <select
                                className="crm-kcard-move-select"
                                aria-label={`Mover ${client.name} para coluna`}
                                value={client.kanbanCol}
                                disabled={isBusy}
                                onChange={e => moveClientToColumn(client, e.target.value)}
                              >
                                {KANBAN_COLUMNS.map(opt => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.id === client.kanbanCol ? `↳ ${opt.title}` : `Mover → ${opt.title}`}
                                  </option>
                                ))}
                              </select>
                            </footer>
                          </article>
                        )
                      })
                    )}
                  </div>
                </div>
              )
            })}
          </section>
        </>
      ) : (
        /* ================= VIEW 2: CLASSIC DETAILED LIST VIEW ================= */
        <section className="crm-clients-list">
          {filteredClients.length === 0 ? (
            <div className="crm-empty-state">
              <Users size={36} color="#475569" />
              <h3>Nenhum cliente encontrado</h3>
              <p>Ajusta os filtros de pesquisa ou cria já um convite VIP grátis para testar.</p>
            </div>
          ) : (
            filteredClients.map(client => {
              const isTrial = client.status === 'trial_active'
              const isSubscribed = client.status === 'subscribed'
              const isUnpaid = client.status === 'unpaid'
              const isCancelled = client.status === 'cancelled'
              const trialDaysLeft = trialDaysRemaining(client)
              const canGiftOrDiscount = !client.lead && !isCancelled

              return (
                <article key={client.id} className={`crm-client-card ${client.status}`}>
                  <div className="client-top-row">
                    <div className="client-avatar-info">
                      <div className="client-avatar">{(client.name || 'C').slice(0, 2).toUpperCase()}</div>
                      <div>
                        <h3 className="client-name">{client.name}</h3>
                        <div className="client-contacts">
                          <span className="contact-item"><Mail size={12} color="#059669" /> {client.email}</span>
                          {client.phone && <span className="contact-item"><Phone size={12} color="#34D399" /> {client.phone}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="client-status-badge-wrap" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {client.discount?.percent_off && (
                        <span className="crm-kdisc-tag"><Tag size={11} /> {client.discount.percent_off}% OFF</span>
                      )}
                      {isTrial && <span className="badge-pill trial"><span className="pulse-dot-green" /> Em Teste ({trialDaysLeft}d)</span>}
                      {isSubscribed && <span className="badge-pill subscribed"><CheckCircle2 size={13} color="#10B981" /> Subscrito</span>}
                      {isUnpaid && <span className="badge-pill unpaid"><AlertCircle size={13} color="#F59E0B" /> Não Pago</span>}
                      {isCancelled && <span className="badge-pill cancelled"><XCircle size={13} color="#EF4444" /> Cancelado</span>}
                    </div>
                  </div>

                  <div className="client-details-grid">
                    <div className="detail-item">
                      <span className="label">Plano</span>
                      <strong className="value">{planLabel(client.plan_type)}</strong>
                    </div>
                    <div className="detail-item">
                      <span className="label">Total Pago</span>
                      <strong className="value" style={{ color: '#059669' }}>{fmtEur(client.amount_paid || 0)}</strong>
                    </div>
                    <div className="detail-item">
                      <span className="label">Próxima Cobrança</span>
                      <strong className="value">{client.next_billing_date ? client.next_billing_date.slice(0, 10) : '—'}</strong>
                    </div>
                    <div className="detail-item">
                      <span className="label">Objetivo</span>
                      <strong className="value">{GOAL_LABEL[client.goal] || 'Queima de Gordura'}</strong>
                    </div>
                  </div>

                  {client.notes && (
                    <div className="client-notes-box">
                      <small><strong>Notas:</strong> {client.notes}</small>
                    </div>
                  )}

                  <footer className="client-action-bar">
                    <button type="button" className="crm-action-btn btn-whatsapp" onClick={() => openMessageModal(client)}>
                      <MessageSquare size={14} /> Mensagem
                    </button>
                    {canGiftOrDiscount ? (
                      <>
                        <button type="button" className="crm-action-btn btn-gift" disabled={busyId === client.id} onClick={() => handleGrantFreeDays(client, 30)}>
                          <Gift size={14} /> +1 Mês Grátis
                        </button>
                        <button type="button" className="crm-action-btn btn-disc" disabled={busyId === client.id} onClick={() => setOfferClientId(client.id)}>
                          <Tag size={14} /> Aplicar Desconto
                        </button>
                      </>
                    ) : (
                      <button type="button" className="crm-action-btn btn-gift" disabled={busyId === client.id} onClick={() => handleSendLeadVipInvite(client, 15)}>
                        <Gift size={14} /> Enviar 15d Grátis
                      </button>
                    )}
                    <button type="button" className="crm-action-btn btn-plan-toggle" onClick={() => setDetailClientId(client.id)}>
                      Detalhes
                    </button>
                    {!client.lead && client.has_access && client.cancel_at_period_end && (
                      <button type="button" className="crm-action-btn btn-grant" onClick={() => handleResume(client)}>
                        <Unlock size={14} /> Retomar
                      </button>
                    )}
                    {!client.lead && client.has_access && (
                      <button type="button" className="crm-action-btn btn-revoke" onClick={() => setConfirmCancelClient(client)}>
                        <Lock size={14} /> Cancelar
                      </button>
                    )}
                  </footer>
                </article>
              )
            })
          )}
        </section>
      )}

      {/* ================= NATIVE DIALOG: GERADOR DE CONVITES VIP ================= */}
      <dialog
        ref={inviteDialogRef}
        className="crm-native-dialog"
        aria-labelledby="crm-invite-title"
        closedby="any"
        onClose={() => setInviteModalOpen(false)}
      >
        <header className="crm-modal-header" style={{ background: 'linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)' }}>
          <div className="modal-title-wrap">
            <Gift size={20} color="#059669" />
            <div>
              <h3 id="crm-invite-title">Convidar Pessoas VIP (Grátis / Desconto)</h3>
              <small style={{ color: '#047857', fontSize: 12, fontWeight: 600 }}>Links de 7 dias a 1 ano grátis, prontos a enviar</small>
            </div>
          </div>
          <button type="button" className="btn-modal-close" onClick={() => setInviteModalOpen(false)} aria-label="Fechar">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleGenerateInvite} className="crm-modal-body">
          {/* Mode selector */}
          <div className="crm-form-group">
            <label>Tipo de convite</label>
            <div className="crm-choice-grid">
              <button
                type="button"
                className={`crm-choice-pill ${invMode === 'checkout' ? 'active' : ''}`}
                onClick={() => setInvMode('checkout')}
              >
                <strong>Subscrição Stripe (0 € hoje)</strong>
                <small>Entra no teste grátis e renova depois</small>
              </button>
              <button
                type="button"
                className={`crm-choice-pill ${invMode === 'vip_pass' ? 'active' : ''}`}
                onClick={() => setInvMode('vip_pass')}
              >
                <strong>Passe VIP sem Cartão</strong>
                <small>Desbloqueio imediato para amigos/influencers</small>
              </button>
            </div>
          </div>

          {/* Days selector */}
          <div className="crm-form-group">
            <label>Período grátis oferecido</label>
            <div className="crm-pill-row">
              {INVITE_DAYS.map(d => (
                <button
                  key={d}
                  type="button"
                  className={`crm-mini-pill ${invDays === d ? 'active' : ''}`}
                  onClick={() => setInvDays(d)}
                  aria-pressed={invDays === d}
                >
                  {daysLabel(d)}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Discount on renewal (Stripe checkout mode) */}
          {invMode === 'checkout' && (
            <>
              <div className="crm-form-group">
                <label>Desconto adicional na renovação (Cupão Stripe)</label>
                <div className="crm-pill-row">
                  {[0, 20, 30, 50].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      className={`crm-mini-pill ${invDiscount === pct ? 'active' : ''}`}
                      onClick={() => setInvDiscount(pct)}
                    >
                      {pct === 0 ? 'Sem desconto' : `${pct}% OFF`}
                    </button>
                  ))}
                </div>
              </div>
              {invDiscount > 0 && (
                <div className="crm-pill-row">
                  <button type="button" className={`crm-mini-pill ${invDuration === 'once' ? 'active' : ''}`} onClick={() => setInvDuration('once')}>
                    Só na 1.ª fatura
                  </button>
                  <button type="button" className={`crm-mini-pill ${invDuration === 'forever' ? 'active' : ''}`} onClick={() => setInvDuration('forever')}>
                    Para sempre (vitalício)
                  </button>
                </div>
              )}
            </>
          )}

          {/* Optional label */}
          <div className="crm-form-group">
            <label htmlFor="crm-inv-label">Etiqueta / Nome do convidado (opcional)</label>
            <input
              id="crm-inv-label"
              type="text"
              className="crm-input"
              placeholder="Ex.: Convite Influencer — Mariana · ou Parceiro VIP"
              value={invLabel}
              onChange={e => setInvLabel(e.target.value)}
            />
          </div>

          <button type="submit" className="crm-btn primary" style={{ width: '100%', justifyContent: 'center', padding: '12px 16px' }} disabled={invBusy}>
            <Sparkles size={15} /> {invBusy ? 'A gerar link VIP…' : 'Gerar Link VIP Agora'}
          </button>

          {/* Latest generated invite */}
          {latestInvite && (
            <div className="crm-generated-invite-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong style={{ fontSize: 13, color: '#065F46' }}>✓ {latestInvite.label}</strong>
                <span className="crm-kdisc-tag">{latestInvite.mode === 'vip_pass' ? 'Sem Cartão' : 'Checkout 0 €'}</span>
              </div>
              <input
                type="text"
                readOnly
                value={latestInvite.url}
                onFocus={e => e.target.select()}
                className="crm-input"
                style={{ width: '100%', boxSizing: 'border-box', fontSize: 11.5, fontFamily: 'monospace', marginBottom: 8 }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="crm-btn secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => copyLink(latestInvite.url)}>
                  {copiedUrl === latestInvite.url ? <><Check size={14} color="#059669" /> Copiado</> : <><Copy size={14} /> Copiar Link</>}
                </button>
                <button type="button" className="crm-btn primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => shareInviteWhatsApp(latestInvite)}>
                  <Send size={14} /> Enviar WhatsApp
                </button>
              </div>
            </div>
          )}

          {/* Recent invites history */}
          {savedInvites.length > 0 && (
            <div className="crm-invite-history">
              <span className="label" style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
                Últimos convites gerados
              </span>
              {savedInvites.slice(0, 4).map((inv, idx) => (
                <div key={inv.createdAt + idx} className="crm-invite-history-row">
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 12.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.label}</strong>
                    <small style={{ color: '#64748B', fontSize: 11 }}>{inv.mode === 'vip_pass' ? 'Passe VIP sem cartão' : 'Stripe 0 € hoje'}</small>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button type="button" className="crm-mini-icon-btn" onClick={() => copyLink(inv.url)} title="Copiar link">
                      {copiedUrl === inv.url ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                    </button>
                    <button type="button" className="crm-mini-icon-btn wa" onClick={() => shareInviteWhatsApp(inv)} title="Enviar WhatsApp">
                      <Send size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      </dialog>

      {/* ================= NATIVE DIALOG: 1-CLICK DISCOUNT & FREE DAYS ================= */}
      <dialog
        ref={offerDialogRef}
        className="crm-native-dialog crm-confirm-dialog"
        aria-labelledby="crm-offer-title"
        closedby="any"
        onClose={() => setOfferClientId(null)}
      >
        {offerClient && (
          <>
            <header className="crm-modal-header">
              <div className="modal-title-wrap">
                <Tag size={18} color="#7C3AED" />
                <div>
                  <h3 id="crm-offer-title">Desconto & Dias Grátis</h3>
                  <small style={{ color: '#64748B', fontSize: 12 }}>{offerClient.name} · {offerClient.email}</small>
                </div>
              </div>
              <button type="button" className="btn-modal-close" onClick={() => setOfferClientId(null)} aria-label="Fechar">
                <X size={18} />
              </button>
            </header>

            <div className="crm-modal-body">
              <div className="crm-form-group">
                <label>Oferecer tempo grátis (adia cobrança na Stripe)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {FREE_TIME_DAYS.map(d => (
                    <button key={d} type="button" className={`crm-btn ${d === 30 ? 'primary' : 'secondary'}`}
                      style={{ justifyContent: 'center', padding: '10px 8px' }} disabled={busyId === offerClient.id}
                      onClick={async () => { const c = offerClient; setOfferClientId(null); await handleGrantFreeDays(c, d) }}>
                      <Gift size={14} color={d === 30 ? undefined : '#059669'} /> +{daysLabel(d)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="crm-form-group">
                <label>Duração do cupão de desconto Stripe</label>
                <div className="crm-pill-row">
                  <button type="button" className={`crm-mini-pill ${offerDuration === 'once' ? 'active' : ''}`} onClick={() => setOfferDuration('once')}>
                    Próxima fatura
                  </button>
                  <button type="button" className={`crm-mini-pill ${offerDuration === 'forever' ? 'active' : ''}`} onClick={() => setOfferDuration('forever')}>
                    Para sempre (vitalício)
                  </button>
                </div>
              </div>

              <div className="crm-form-group">
                <label>Aplicar cupão em 1 clique</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  {[20, 30, 50, 100].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      className="crm-btn secondary"
                      style={{ justifyContent: 'center', padding: '10px 12px' }}
                      disabled={busyId === offerClient.id}
                      onClick={async () => { const c = offerClient; setOfferClientId(null); await handleApplyDiscount(c, pct, offerDuration) }}
                    >
                      <Tag size={13} color="#7C3AED" /> {pct === 100 ? '100% OFF (Grátis)' : `${pct}% OFF`}
                    </button>
                  ))}
                </div>
              </div>

              {offerClient.discount && (
                <button
                  type="button"
                  className="crm-action-btn btn-revoke"
                  style={{ justifyContent: 'center', width: '100%' }}
                  disabled={busyId === offerClient.id}
                  onClick={async () => { const c = offerClient; setOfferClientId(null); await handleApplyDiscount(c, 0, 'once') }}
                >
                  Remover desconto ativo ({offerClient.discount.name})
                </button>
              )}
            </div>
          </>
        )}
      </dialog>

      {/* ================= NATIVE DIALOG: CLIENT DETAIL & STRIPE INSPECTOR ================= */}
      <dialog
        ref={detailDialogRef}
        className="crm-native-dialog"
        aria-labelledby="crm-detail-title"
        closedby="any"
        onClose={() => setDetailClientId(null)}
      >
        {detailClient && (
          <>
            <header className="crm-modal-header">
              <div className="modal-title-wrap">
                <div className="crm-kcard-avatar">{(detailClient.name || 'C').slice(0, 2).toUpperCase()}</div>
                <div>
                  <h3 id="crm-detail-title">{detailClient.name}</h3>
                  <small style={{ color: '#64748B', fontSize: 12 }}>{detailClient.email}</small>
                </div>
              </div>
              <button type="button" className="btn-modal-close" onClick={() => setDetailClientId(null)} aria-label="Fechar detalhes">
                <X size={18} />
              </button>
            </header>

            <div className="crm-modal-body">
              <div className="client-details-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <div className="detail-item">
                  <span className="label">Plano Stripe</span>
                  <strong className="value">{planLabel(detailClient.plan_type)}</strong>
                </div>
                <div className="detail-item">
                  <span className="label">Total Pago</span>
                  <strong className="value" style={{ color: '#059669' }}>{fmtEur(detailClient.amount_paid || 0)}</strong>
                </div>
                <div className="detail-item">
                  <span className="label">Próxima Cobrança</span>
                  <strong className="value">{detailClient.next_billing_date ? detailClient.next_billing_date.slice(0, 10) : '—'}</strong>
                </div>
                <div className="detail-item">
                  <span className="label">Desconto / Origem</span>
                  <strong className="value" style={{ fontSize: 12 }}>
                    {detailClient.discount?.name || detailClient.invite_label || 'Padrão'}
                  </strong>
                </div>
              </div>

              <div className="crm-form-group">
                <label htmlFor="crm-note-input">Notas internas do gestor</label>
                <textarea
                  id="crm-note-input"
                  rows={3}
                  value={noteDraft}
                  onChange={e => setNoteDraft(e.target.value)}
                  placeholder="Ex.: Contactado no WhatsApp, ofereci 1 mês grátis…"
                  className="crm-textarea"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="crm-btn secondary" onClick={handleSaveNote} disabled={busyId === detailClient.id}>
                    Guardar nota
                  </button>
                </div>
              </div>

              {!detailClient.lead && detailClient.has_access && (
                <div className="crm-detail-stripe-actions">
                  <span className="label" style={{ fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
                    Ações diretas na Stripe
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    <button type="button" className="crm-action-btn btn-gift" disabled={busyId === detailClient.id}
                      onClick={() => handleGrantFreeDays(detailClient, 30)}>
                      <Gift size={14} /> +1 Mês Grátis
                    </button>
                    <button type="button" className="crm-action-btn btn-disc" disabled={busyId === detailClient.id}
                      onClick={() => { const id = detailClient.id; setDetailClientId(null); setOfferClientId(id) }}>
                      <Tag size={14} /> Aplicar Desconto
                    </button>
                    {['annual', 'quarterly', 'monthly'].filter(p => p !== detailClient.plan_type).map(p => (
                      <button key={p} type="button" className="crm-action-btn btn-plan-toggle" disabled={busyId === detailClient.id}
                        onClick={() => handleChangePlan(detailClient, p)}>
                        <ArrowUpRight size={14} /> Mudar p/ {planLabel(p, 'short').split(' · ')[0]}
                      </button>
                    ))}
                    {detailClient.cancel_at_period_end ? (
                      <button type="button" className="crm-action-btn btn-grant" disabled={busyId === detailClient.id} onClick={() => handleResume(detailClient)}>
                        <Unlock size={14} /> Retomar
                      </button>
                    ) : (
                      <button type="button" className="crm-action-btn btn-revoke" disabled={busyId === detailClient.id}
                        onClick={() => { setDetailClientId(null); setConfirmCancelClient(detailClient) }}>
                        <Lock size={14} /> Cancelar
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <footer className="crm-modal-footer">
              <button type="button" className="btn-modal-secondary" onClick={() => { navigator.clipboard?.writeText(detailClient.email); showToast('E-mail copiado.') }}>
                <Copy size={14} /> Copiar E-mail
              </button>
              <button type="button" className="btn-modal-primary btn-wa" onClick={() => { const c = detailClient; setDetailClientId(null); openMessageModal(c) }}>
                <MessageSquare size={14} /> Mensagem / WhatsApp
              </button>
            </footer>
          </>
        )}
      </dialog>

      {/* ================= NATIVE DIALOG: DESTRUCTIVE CANCEL CONFIRMATION ================= */}
      <dialog
        ref={confirmDialogRef}
        className="crm-native-dialog crm-confirm-dialog"
        aria-labelledby="crm-cancel-title"
        closedby="any"
        onClose={() => setConfirmCancelClient(null)}
      >
        {confirmCancelClient && (
          <>
            <header className="crm-modal-header">
              <div className="modal-title-wrap">
                <Lock size={18} color="#DC2626" />
                <h3 id="crm-cancel-title">Cancelar subscrição na Stripe</h3>
              </div>
              <button type="button" className="btn-modal-close" onClick={() => setConfirmCancelClient(null)} aria-label="Fechar">
                <X size={18} />
              </button>
            </header>

            <div className="crm-modal-body">
              <p style={{ margin: 0, fontSize: 14, color: '#334155', lineHeight: 1.5 }}>
                Escolhe como cancelar a subscrição de <strong>{confirmCancelClient.name}</strong> ({confirmCancelClient.email}):
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="crm-btn secondary"
                  style={{ justifyContent: 'center', padding: '12px 14px' }}
                  disabled={busyId === confirmCancelClient.id}
                  onClick={async () => {
                    const c = confirmCancelClient
                    setConfirmCancelClient(null)
                    await runAction(c, () => cancelClientAtPeriodEnd(c), `Renovação desligada para ${c.name} (mantém acesso até ao fim do período).`)
                  }}
                >
                  Desligar renovação no fim do período (recomendado)
                </button>
                <button
                  type="button"
                  className="crm-action-btn btn-revoke"
                  style={{ justifyContent: 'center', padding: '12px 14px' }}
                  disabled={busyId === confirmCancelClient.id}
                  onClick={async () => {
                    const c = confirmCancelClient
                    setConfirmCancelClient(null)
                    await runAction(c, () => cancelClientNow(c), `Subscrição de ${c.name} cancelada imediatamente na Stripe.`)
                  }}
                >
                  Cancelar imediatamente (revoga acesso já)
                </button>
              </div>
            </div>

            <footer className="crm-modal-footer">
              <button type="button" className="btn-modal-primary btn-wa" autoFocus onClick={() => setConfirmCancelClient(null)}>
                Manter subscrição
              </button>
            </footer>
          </>
        )}
      </dialog>

      {/* ================= NATIVE DIALOG: WHATSAPP / EMAIL RECOVERY ================= */}
      <dialog
        ref={msgDialogRef}
        className="crm-native-dialog"
        aria-labelledby="crm-msg-title"
        closedby="any"
        onClose={() => setMsgModalClient(null)}
      >
        {msgModalClient && (
          <>
            <header className="crm-modal-header">
              <div className="modal-title-wrap">
                <MessageSquare size={18} color="#059669" />
                <h3 id="crm-msg-title">Mensagem para {msgModalClient.name}</h3>
              </div>
              <button type="button" className="btn-modal-close" onClick={() => setMsgModalClient(null)} aria-label="Fechar">
                <X size={18} />
              </button>
            </header>

            <div className="crm-modal-body">
              <div className="crm-form-group">
                <label htmlFor="crm-wa-phone">Número de WhatsApp (com indicativo do país):</label>
                <input
                  id="crm-wa-phone"
                  type="tel"
                  placeholder="Ex: +351 912 345 678"
                  value={customPhone}
                  onChange={e => setCustomPhone(e.target.value)}
                  className="crm-input"
                />
              </div>

              <div className="crm-form-group">
                <label>Modelo de Mensagem Pronta:</label>
                <div className="template-chips-grid">
                  {Object.entries(MESSAGE_TEMPLATES).map(([key, tmpl]) => (
                    <button
                      key={key}
                      type="button"
                      className={`template-chip ${selectedTemplateKey === key ? 'active' : ''}`}
                      onClick={() => handleTemplateSelect(key)}
                    >
                      <span>{tmpl.label}</span>
                      <small>{tmpl.badge}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="crm-form-group">
                <label htmlFor="crm-wa-text">Texto da Mensagem (editável):</label>
                <textarea
                  id="crm-wa-text"
                  rows={5}
                  value={customMsgText}
                  onChange={e => setCustomMsgText(e.target.value)}
                  className="crm-textarea"
                />
              </div>
            </div>

            <footer className="crm-modal-footer">
              <button type="button" className="btn-modal-secondary" onClick={handleCopyText}>
                <Copy size={14} /> Copiar
              </button>
              <button type="button" className="btn-modal-secondary" onClick={handleOpenEmail}>
                <Mail size={14} /> E-mail
              </button>
              <button type="button" className="btn-modal-primary btn-wa" onClick={handleOpenWhatsApp}>
                <Send size={15} /> Abrir WhatsApp
              </button>
            </footer>
          </>
        )}
      </dialog>
    </div>
  )
}
