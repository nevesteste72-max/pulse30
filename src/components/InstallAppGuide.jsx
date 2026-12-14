import { Fragment, useEffect, useState } from 'react'
import {
  Share,
  PlusSquare,
  MoreVertical,
  Download,
  Copy,
  Check,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Smartphone
} from 'lucide-react'
import { usePwaInstall, triggerNativeInstall, buildBrowserHandoffUrl } from '../lib/pwaInstall.js'
import { getAccessToken } from '../lib/billing.js'
import { tx, txFor } from '../lib/appText.js'

// Fills {0}, {1}… of a translated sentence with React nodes (bold words).
const rich = (str, ...nodes) => str.split(/\{(\d+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[+part]}</Fragment> : part))

// lang: the screen's own language when it has one (the welcome card after payment); otherwise
// the app language.
export default function InstallAppGuide({ compact = false, onInstalled, lang }) {
  const t = (pt, ...args) => (lang ? txFor(lang, pt, ...args) : tx(pt, ...args))
  const pwa = usePwaInstall()
  const [platformTab, setPlatformTab] = useState(() => pwa.recommendedTab)
  const [installing, setInstalling] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    if (pwa.installed) onInstalled?.()
  }, [pwa.installed, onInstalled])

  const handleNativeInstall = async () => {
    if (installing) return
    setInstalling(true)
    setStatusMsg('')
    try {
      // Called directly inside click handler to preserve transient user activation.
      const res = await triggerNativeInstall()
      setStatusMsg(res.message)
      if (res.outcome === 'accepted') onInstalled?.()
    } finally {
      setInstalling(false)
    }
  }

  const handleCopyHandoff = async () => {
    const url = buildBrowserHandoffUrl(window.location.origin, getAccessToken())
    try {
      await navigator.clipboard.writeText(url)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 3200)
    } catch {
      window.prompt(t('Copia este link e abre no Safari ou Chrome:'), url)
    }
  }

  const targetBrowserLabel = pwa.isIOS ? 'Safari' : 'Chrome'

  return (
    <div className={`pwa-guide ${compact ? 'is-compact' : ''}`}>
      {/* App Identity Preview */}
      <div className="pwa-app-preview">
        <img
          src="/icon-180.png"
          alt={t('Ícone Pulse30')}
          width="48"
          height="48"
          className="pwa-app-icon"
        />
        <div className="pwa-app-meta">
          <strong>{t('Pulse30 · Desafio 30 Dias')}</strong>
          <span>{t('Ícone no ecrã inicial · Abre em ecrã inteiro sem ocupar memória')}</span>
        </div>
      </div>

      {/* Already Installed Banner */}
      {pwa.installed && (
        <div className="pwa-installed-box" role="status">
          <CheckCircle2 size={20} color="#FF6A1F" style={{ flexShrink: 0 }} />
          <div>
            <strong>{t('App Pulse30 instalada!')}</strong>
            <span>{t('Já podes abrir o teu treino diretamente a partir do ecrã inicial do telemóvel.')}</span>
          </div>
        </div>
      )}

      {/* In-App Browser Warning (Instagram / Facebook / TikTok) */}
      {!pwa.installed && pwa.isInAppBrowser && (
        <div className="pwa-inapp-card">
          <div className="pwa-inapp-head">
            <AlertCircle size={17} color="#FF6A1F" style={{ flexShrink: 0 }} />
            <span>{rich(t('Estás no navegador do {0}'), <strong>{pwa.inAppBrowser}</strong>)}</span>
          </div>
          <p className="pwa-inapp-desc">
            {rich(t('Para instalar o ícone no teu telemóvel, abre primeiro este link no {0}:'), <strong>{targetBrowserLabel}</strong>)}
          </p>
          <ol className="pwa-mini-steps">
            <li>
              {rich(t('Toca nos {0} no canto do ecrã e escolhe {1}.'), <strong>{t('três pontos (⋯ ou ⋮)')}</strong>, <strong>{t('“Abrir no {0}”', targetBrowserLabel)}</strong>)}
            </li>
            <li>
              {rich(t('Ou copia o teu link direto abaixo e cola no {0} — a tua conta e o teu plano abrem já desbloqueados.'), <strong>{targetBrowserLabel}</strong>)}
            </li>
          </ol>
          <button
            type="button"
            className="pwa-copy-handoff-btn"
            onClick={handleCopyHandoff}
          >
            {copiedLink ? <Check size={15} /> : <Copy size={15} />}
            <span>
              {copiedLink
                ? t('Link copiado! Agora cola no {0}', targetBrowserLabel)
                : t('Copiar link para abrir no {0}', targetBrowserLabel)}
            </span>
          </button>
        </div>
      )}

      {/* Platform Switcher (auto-detected, switchable if needed) */}
      {!pwa.installed && (
        <>
          <div className="pwa-platform-tabs" role="tablist" aria-label={t('Escolher sistema do telemóvel')}>
            <button
              type="button"
              role="tab"
              aria-selected={platformTab === 'ios'}
              className={`pwa-ptab ${platformTab === 'ios' ? 'is-active' : ''}`}
              onClick={() => setPlatformTab('ios')}
            >
              <Smartphone size={14} />
              <span>iPhone (iOS)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={platformTab === 'android'}
              className={`pwa-ptab ${platformTab === 'android' ? 'is-active' : ''}`}
              onClick={() => setPlatformTab('android')}
            >
              <Smartphone size={14} />
              <span>Android</span>
            </button>
          </div>

          {platformTab === 'ios' ? (
            <div className="pwa-steps-panel" role="tabpanel" aria-label={t('Passos para iPhone')}>
              {pwa.iosBrowser !== 'safari' && pwa.iosBrowser !== 'inapp' && pwa.isIOS && (
                <div className="pwa-browser-tip">
                  <ExternalLink size={14} style={{ flexShrink: 0 }} />
                  <span>
                    {rich(t('No {0} para iPhone, o botão {1} fica na barra de endereço em cima (ou abre no Safari).'), pwa.iosBrowser === 'chrome' ? 'Chrome' : pwa.iosBrowser === 'edge' ? 'Edge' : 'Firefox', <strong>{t('Partilhar')}</strong>)}
                  </span>
                </div>
              )}

              <ol className="pwa-step-list">
                <li className="pwa-step-item">
                  <span className="pwa-step-num">1</span>
                  <div className="pwa-step-copy">
                    <div className="pwa-step-title">
                      {rich(t('Toca no botão {0}'), <strong>{t('Partilhar')}</strong>)}{' '}
                      <span className="pwa-key-pill" aria-hidden="true">
                        <Share size={13} />
                      </span>
                    </div>
                    <p>{t('Encontra o quadrado com a seta para cima na barra inferior do Safari.')}</p>
                  </div>
                </li>

                <li className="pwa-step-item">
                  <span className="pwa-step-num">2</span>
                  <div className="pwa-step-copy">
                    <div className="pwa-step-title">
                      {rich(t('Escolhe {0}'), <strong>{t('“Ecrã principal”')}</strong>)}{' '}
                      <span className="pwa-key-pill" aria-hidden="true">
                        <PlusSquare size={13} />
                      </span>
                    </div>
                    <p>{t('Desliza a lista para baixo e toca em “Ecrã principal” (ou “Adicionar ao ecrã inicial”).')}</p>
                  </div>
                </li>

                <li className="pwa-step-item">
                  <span className="pwa-step-num">3</span>
                  <div className="pwa-step-copy">
                    <div className="pwa-step-title">
                      {rich(t('Toca em {0} em cima à direita'), <strong>{t('“Adicionar”')}</strong>)}
                    </div>
                    <p>{rich(t('O ícone {0} aparece logo no teu iPhone como uma app nativa.'), <strong>Pulse30</strong>)}</p>
                  </div>
                </li>
              </ol>
            </div>
          ) : (
            <div className="pwa-steps-panel" role="tabpanel" aria-label={t('Passos para Android')}>
              {/* Native 1-Click Install CTA — shown ONLY when navigator.install() or beforeinstallprompt is available */}
              {pwa.canNativeInstall && (
                <button
                  type="button"
                  className="pwa-native-install-btn"
                  aria-disabled={installing ? 'true' : undefined}
                  onClick={handleNativeInstall}
                >
                  <Download size={18} />
                  <span>{installing ? t('A abrir instalação…') : t('Instalar App Pulse30 Agora (1 toque)')}</span>
                </button>
              )}

              {statusMsg && (
                <p className="pwa-status-msg" role="status">{statusMsg}</p>
              )}

              <ol className="pwa-step-list">
                <li className="pwa-step-item">
                  <span className="pwa-step-num">1</span>
                  <div className="pwa-step-copy">
                    <div className="pwa-step-title">
                      {rich(t('Toca no menu {0}'), <strong>{t('três pontos')}</strong>)}{' '}
                      <span className="pwa-key-pill" aria-hidden="true">
                        <MoreVertical size={13} />
                      </span>
                    </div>
                    <p>{t('No canto superior direito do Chrome (ou navegador do teu Android).')}</p>
                  </div>
                </li>

                <li className="pwa-step-item">
                  <span className="pwa-step-num">2</span>
                  <div className="pwa-step-copy">
                    <div className="pwa-step-title">
                      {rich(t('Toca em {0}'), <strong>{t('“Instalar aplicação”')}</strong>)}
                    </div>
                    <p>{t('Também pode aparecer como “Adicionar ao ecrã principal”.')}</p>
                  </div>
                </li>

                <li className="pwa-step-item">
                  <span className="pwa-step-num">3</span>
                  <div className="pwa-step-copy">
                    <div className="pwa-step-title">
                      {rich(t('Confirma em {0}'), <strong>{t('“Instalar”')}</strong>)}
                    </div>
                    <p>{rich(t('A app {0} fica guardada no ecrã inicial do teu telemóvel.'), <strong>Pulse30</strong>)}</p>
                  </div>
                </li>
              </ol>
            </div>
          )}
        </>
      )}
    </div>
  )
}
