import { Fragment, useEffect, useState } from 'react'
import { X, ShieldCheck, FileText, Lock, HelpCircle, CheckCircle2, RotateCcw } from 'lucide-react'

import { SELLER } from '../lib/seller.js'
import { useStore } from '../store/useStore.js'
import { txFor, appLang } from '../lib/appText.js'

// Fills {0}, {1}… of a translated sentence with React nodes (bold words, links).
const rich = (str, ...nodes) => str.split(/\{(\d+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[+part]}</Fragment> : part))

// Opened from the quiz, so it follows the quiz language (S.lang) like the rest of that screen.
export default function LegalModal({ open, onClose, initialTab = 'terms', lang }) {
  const [activeTab, setActiveTab] = useState(initialTab)
  useEffect(() => {
    if (open) setActiveTab(initialTab)
  }, [open, initialTab])
  const storeLang = useStore(s => s.S.lang)
  const activeLang = lang || storeLang || appLang()
  const t = (pt, ...args) => txFor(activeLang, pt, ...args)

  if (!open) return null

  return (
    <div className="sub-modal-backdrop vfade" onClick={onClose}>
      <div
        className="sub-modal-card vfade"
        style={{ maxWidth: 520, maxHeight: '88vh', overflowY: 'auto', textAlign: 'left', padding: '24px 20px' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: '#332416', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={20} color="#FF6A1F" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#F3F5EF' }}>{t('Transparência & Políticas')}</h3>
              <p style={{ margin: 0, fontSize: 11.5, color: '#A0A99E' }}>{t('Protocolo Pulse30 · Treino em Casa')}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ border: 'none', background: '#1A201B', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <X size={16} color="#CDD4C9" />
          </button>
        </div>

        {/* Tab Selector */}
        <div style={{ display: 'flex', gap: 6, background: '#1A201B', padding: 4, borderRadius: 10, marginBottom: 18, overflowX: 'auto' }}>
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            style={{
              flex: 1, padding: '8px 10px', fontSize: 12, fontWeight: 700, borderRadius: 8, border: 'none', cursor: 'pointer',
              background: activeTab === 'terms' ? '#141915' : 'transparent',
              color: activeTab === 'terms' ? '#FF6A1F' : '#A0A99E',
              boxShadow: activeTab === 'terms' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            {t('Termos')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            style={{
              flex: 1, padding: '8px 10px', fontSize: 12, fontWeight: 700, borderRadius: 8, border: 'none', cursor: 'pointer',
              background: activeTab === 'privacy' ? '#141915' : 'transparent',
              color: activeTab === 'privacy' ? '#FF6A1F' : '#A0A99E',
              boxShadow: activeTab === 'privacy' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            {t('Privacidade')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guarantee')}
            style={{
              flex: 1, padding: '8px 10px', fontSize: 12, fontWeight: 700, borderRadius: 8, border: 'none', cursor: 'pointer',
              background: activeTab === 'guarantee' ? '#141915' : 'transparent',
              color: activeTab === 'guarantee' ? '#FF6A1F' : '#A0A99E',
              boxShadow: activeTab === 'guarantee' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            {t('Desistência')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('support')}
            style={{
              flex: 1, padding: '8px 10px', fontSize: 12, fontWeight: 700, borderRadius: 8, border: 'none', cursor: 'pointer',
              background: activeTab === 'support' ? '#141915' : 'transparent',
              color: activeTab === 'support' ? '#FF6A1F' : '#A0A99E',
              boxShadow: activeTab === 'support' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            {t('Suporte')}
          </button>
        </div>

        {/* Tab Content */}
        <div style={{ fontSize: 13, lineHeight: 1.6, color: '#CDD4C9' }}>
          {activeTab === 'terms' && (
            <div>
              <h4 style={{ margin: '0 0 8px', color: '#F3F5EF', fontSize: 15 }}>{t('Termos de utilização')}</h4>
              <p>{t('O Pulse30 é um programa de exercício em casa, sem equipamento, com um plano de 30 dias gerado a partir das tuas respostas e um assistente de treino com inteligência artificial.')}</p>
              <p><strong>{t('Não é um serviço médico.')}</strong> {t('Não substitui o aconselhamento de um médico, fisioterapeuta ou nutricionista. Para de treinar e procura ajuda se sentires dor, tonturas, falta de ar ou dor no peito (emergência: 112; SNS 24: 808 24 24 24). Só para maiores de 18 anos.')}</p>
              <p>{t('Os resultados variam de pessoa para pessoa; as estimativas de peso mostradas são ilustrativas e não são uma promessa.')}</p>
              <h5 style={{ margin: '12px 0 4px', color: '#F3F5EF', fontSize: 13 }}>{t('Pagamentos e subscrição')}</h5>
              <p>{t('O valor inicial, a data da primeira cobrança e as regras de renovação são apresentados com clareza antes de confirmar o pagamento. Podes cancelar a renovação a qualquer momento em Mais › Gerir subscrição.')}</p>
              <p style={{ fontSize: 12, color: '#A0A99E' }}>
                {[SELLER.name, SELLER.nif && `NIF ${SELLER.nif}`, SELLER.address, SELLER.email].filter(Boolean).join(' · ')}
              </p>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div>
              <h4 style={{ margin: '0 0 8px', color: '#F3F5EF', fontSize: 15 }}>{t('Política de privacidade (RGPD)')}</h4>
              <p>
                <strong>{t('Responsável:')}</strong> {t('{0}. Contacto: {1}.', [SELLER.name, SELLER.nif && `NIF ${SELLER.nif}`, SELLER.address].filter(Boolean).join(', '), SELLER.email)}
              </p>
              <ul style={{ paddingLeft: 18, margin: '8px 0 14px' }}>
                <li><strong>{t('Que dados:')}</strong> {t('as respostas do quiz (objetivo, idade, altura, peso, zonas, lesões e condições de saúde), o teu nome e o progresso dos treinos.')}</li>
                <li><strong>{t('Onde ficam:')}</strong> {t('no teu telemóvel (armazenamento do browser). Os pagamentos são processados de forma segura pela Stripe.')}</li>
                <li><strong>{t('Dados de saúde:')}</strong> {t('usados só para adaptar o plano, com o teu consentimento explícito, que podes retirar a qualquer momento apagando os dados (Definições).')}</li>
                <li><strong>{t('Coach IA:')}</strong> {t('quando usas o Coach, as tuas mensagens, o teu nome, o dia do plano e as lesões/condições indicadas são enviados à Google (Gemini) para gerar a resposta, através de servidores da Vercel na UE. Estes fornecedores podem tratar dados fora da UE com as garantias do RGPD (cláusulas contratuais-tipo). Não uses o Coach se não quiseres este envio.')}</li>
                <li><strong>{t('Imagens dos exercícios:')}</strong> {t('carregadas a partir da jsDelivr (CDN).')}</li>
                <li><strong>{t('Análise de utilização:')}</strong> {t('se aceitares cookies, usamos o Microsoft Clarity para melhorar a experiência; os ecrãs de saúde e dados pessoais ficam ocultos.')}</li>
                <li><strong>{t('Direitos:')}</strong> {t('acesso, retificação, apagamento, oposição e portabilidade — escreve para {0}. Podes apresentar queixa à CNPD (www.cnpd.pt).', SELLER.email)}</li>
              </ul>
            </div>
          )}

          {activeTab === 'guarantee' && (
            <div>
              <h4 style={{ margin: '0 0 8px', color: '#F3F5EF', fontSize: 15 }}>{t('Direito de livre resolução')}</h4>
              <p>{t('Tens 14 dias para desistir da compra e pedir reembolso, nos termos da lei (DL 24/2014). Podes fazê-lo em Mais › Gerir subscrição ou por email para {0}.', SELLER.email)}</p>
              <p>{rich(t('Reclamações: {0}.'), <a href={SELLER.complaintsUrl} target="_blank" rel="noreferrer">{t('Livro de Reclamações eletrónico')}</a>)}</p>
            </div>
          )}

          {activeTab === 'support' && (
            <div>
              <h4 style={{ margin: '0 0 8px', color: '#F3F5EF', fontSize: 15 }}>{t('Apoio')}</h4>
              <p>{rich(t('Dúvidas sobre a app, subscrição ou os teus dados: {0}.'), <strong>{SELLER.email}</strong>)}</p>
              {SELLER.sourceUrl && (
                <p style={{ fontSize: 12, color: '#A0A99E' }}>
                  {rich(
                    t('Código-fonte (AGPL-3.0): {0}'),
                    <a href={SELLER.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#FF6A1F', textDecoration: 'underline' }}>
                      {SELLER.sourceUrl}
                    </a>
                  )}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Action button */}
        <div style={{ marginTop: 20 }}>
          <button
            type="button"
            className="stitch-cta-btn"
            style={{ width: '100%', margin: 0 }}
            onClick={onClose}
          >
            <span>{t('Compreendido & Fechar')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
