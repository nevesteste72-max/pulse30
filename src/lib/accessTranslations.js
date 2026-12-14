// Native PT (European PT-PT "tu"), PL, FR, EN, ES translations for Access,
// CheckoutReturn, EmbeddedCheckoutModal, WelcomeModal, and billing error messages.

export const SUPPORTED_ACCESS_LANGS = ['pt', 'pl', 'fr', 'en', 'es']

export const ACCESS_TRANSLATIONS = {
  pt: {
    // Billing / Checkout errors
    checkoutErrOffline: 'Sem ligação à internet. Verifica a rede e tenta outra vez.',
    checkoutErrInvalidBody: 'Confirma o teu nome e e-mail.',
    checkoutErrNotConfigured: 'Os pagamentos estão em manutenção. Tenta daqui a pouco.',
    checkoutErrDefault: 'Não foi possível abrir o pagamento. Tenta outra vez.',

    // Access view (sign-in & reactivation)
    accessLangLabel: 'Escolher idioma',
    accessTitleNew: 'Entrar no Pulse30',
    accessTitleExpired: 'O teu plano está à tua espera',
    accessSubNew: 'Já compraste? Recebe um link de acesso de 1 clique no e-mail que usaste no pagamento.',
    accessSubExpired: 'O teu acesso não está ativo neste momento. Os teus treinos e o progresso continuam guardados.',
    accessEmailLabel: 'E-mail',
    accessEmailPlaceholder: 'o-teu@email.com',
    accessEmailHelp: 'Sem palavra-passe: enviamos um link seguro de 1 clique para o e-mail usado na compra.',
    accessPlanLegend: 'Escolhe o teu plano',
    accessPlanQuarterly: 'Trimestral — {0}/3 meses (≈ {1}/mês) · Mais popular',
    accessPlanAnnual: 'Anual — {0}/ano (≈ {1}/mês)',
    accessPlanMonthly: 'Mensal — {0}/mês',
    accessReactivateBtn: 'Reativar por {0}',
    accessReactivateBusy: 'A abrir pagamento seguro…',
    accessConsentRequired: 'Aceita as condições de renovação para continuar.',
    accessSendLinkNew: 'Enviar link de acesso',
    accessSendLinkExpired: 'Já paguei — enviar link de acesso',
    accessSendingLink: 'A enviar link…',
    accessSentMsg: 'Se {0} tiver uma subscrição ativa, vais receber um link de acesso dentro de 1 minuto. Verifica também a pasta de spam.',
    accessErrOffline: 'Sem ligação à internet. Verifica a rede e tenta outra vez.',
    accessErrNotConfigured: 'O envio de links de acesso está temporariamente em manutenção. Tenta daqui a pouco.',
    accessErrRateLimit: 'Demasiados pedidos seguidos. Aguarda um minuto e tenta outra vez.',
    accessErrInvalidEmail: 'Introduz um endereço de e-mail válido.',
    accessErrGeneric: 'Não foi possível enviar o link agora. Tenta daqui a pouco.',
    accessNoPlanCta: 'Ainda não tenho plano — fazer o quiz grátis',

    // CheckoutReturn view
    returnCheckingPaymentTitle: 'A confirmar o teu pagamento…',
    returnCheckingPaymentSub: 'Só demora uns segundos.',
    returnRestoringAccessTitle: 'A restaurar o teu acesso…',
    returnRestoringAccessSub: 'A sincronizar o teu plano neste dispositivo.',
    returnFailedTitle: 'Quase lá',
    returnErr402: 'Ainda não recebemos a confirmação do pagamento. Se pagaste agora, espera uns segundos e tenta outra vez.',
    returnErrOffline: 'Sem ligação à internet. Verifica a rede e tenta outra vez.',
    returnErrGeneric: 'Não conseguimos confirmar o teu acesso. Tenta outra vez ou pede um novo link.',
    returnRetryBtn: 'Tentar outra vez',
    returnMagicLinkBtn: 'Receber link de acesso por e-mail',

    // EmbeddedCheckoutModal
    embeddedTitle: 'Checkout Seguro',
    embeddedLoading: 'A carregar o pagamento seguro…',
    embeddedCloseAria: 'Fechar pagamento',
    embeddedMountErr: 'Não foi possível carregar o pagamento seguro. Fecha esta janela e tenta outra vez.',

    // WelcomeModal
    welcomeDefaultName: 'Atleta',
    welcomeDayLabel: 'Dia {0}',
    welcomeVipPill: 'Acesso VIP Ativado com Sucesso',
    welcomeCongrats: 'Parabéns, {0}! 🎉',
    welcomeProgramName: 'Pulse30: Desafio 30 Dias',
    welcomeSub: 'O teu protocolo personalizado do {0} foi calibrado e sincronizado com a tua conta.',
    welcomeCheck1: 'Fase 1 Desbloqueada: Treinos 1 a 7',
    welcomeCheck2: 'Coach IA Biomecânico Ativo 24/7',
    welcomeCheck3: 'Bio-Scanner Térmico Pronto',
    welcomeMobileCalloutBefore: 'Antes de começares:',
    welcomeMobileCalloutIOS: 'instala o ícone da app Pulse30 no teu iPhone em 10 segundos para treinares em ecrã inteiro.',
    welcomeMobileCalloutAndroid: 'instala o ícone da app Pulse30 no teu telemóvel em 10 segundos para treinares em ecrã inteiro.',
    welcomeInstallBtn: 'INSTALAR APP NO TELEMÓVEL',
    welcomeSkipBtn: 'Saltar por agora e começar o {0}',
    welcomeStartNowBtn: 'COMEÇAR O {0} AGORA',
    welcomeBackBtn: 'Voltar',
    welcomeInstallTimePill: 'Instalação · 10 seg',
    welcomeInstallTitle: 'Coloca o Pulse30 no ecrã inicial',
    welcomeInstallSub: 'Assim abres o teu plano diário com 1 toque — sem procurar no navegador.',
    welcomeInstalledStartBtn: 'JÁ INSTALEI · COMEÇAR O {0}',
    welcomeLaterBrowserBtn: 'Fazer mais tarde · Entrar no navegador'
  },

  pl: {
    // Billing / Checkout errors
    checkoutErrOffline: 'Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie.',
    checkoutErrInvalidBody: 'Sprawdź swoje imię i adres e-mail.',
    checkoutErrNotConfigured: 'Płatności są chwilowo w konserwacji. Spróbuj ponownie za chwilę.',
    checkoutErrDefault: 'Nie udało się otworzyć płatności. Spróbuj ponownie.',

    // Access view (sign-in & reactivation)
    accessLangLabel: 'Wybierz język',
    accessTitleNew: 'Zaloguj się do Pulse30',
    accessTitleExpired: 'Twój plan na Ciebie czeka',
    accessSubNew: 'Masz już plan? Otrzymaj bezpieczny link logowania 1 kliknięciem na e-mail użyty przy płatności.',
    accessSubExpired: 'Twój dostęp nie jest teraz aktywny. Twoje treningi i postępy są bezpiecznie zapisane.',
    accessEmailLabel: 'Adres e-mail',
    accessEmailPlaceholder: 'twoj@email.pl',
    accessEmailHelp: 'Bez hasła: wyślemy jednorazowy link logowania na adres e-mail użyty podczas zakupu.',
    accessPlanLegend: 'Wybierz swój plan',
    accessPlanQuarterly: 'Kwartalny — {0}/3 mies. (≈ {1}/mies.) · Najpopularniejszy',
    accessPlanAnnual: 'Roczny — {0}/rok (≈ {1}/mies.)',
    accessPlanMonthly: 'Miesięczny — {0}/mies.',
    accessReactivateBtn: 'Reaktywuj za {0}',
    accessReactivateBusy: 'Otwieranie bezpiecznej płatności…',
    accessConsentRequired: 'Zaakceptuj warunki odnawiania subskrypcji, aby kontynuować.',
    accessSendLinkNew: 'Wyślij link dostępu',
    accessSendLinkExpired: 'Już opłaciłem/am — wyślij link dostępu',
    accessSendingLink: 'Wysyłanie linku…',
    accessSentMsg: 'Jeśli adres {0} ma aktywną subskrypcję, otrzymasz link dostępu w ciągu 1 minuty. Sprawdź też folder Spam.',
    accessErrOffline: 'Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie.',
    accessErrNotConfigured: 'Wysyłanie linków dostępu jest chwilowo w konserwacji. Spróbuj ponownie za chwilę.',
    accessErrRateLimit: 'Zbyt wiele prób z rzędu. Poczekaj minutę i spróbuj ponownie.',
    accessErrInvalidEmail: 'Wpisz poprawny adres e-mail.',
    accessErrGeneric: 'Nie udało się teraz wysłać linku. Spróbuj ponownie za chwilę.',
    accessNoPlanCta: 'Nie mam jeszcze planu — zrób darmowy quiz',

    // CheckoutReturn view
    returnCheckingPaymentTitle: 'Potwierdzamy Twoją płatność…',
    returnCheckingPaymentSub: 'To potrwa tylko kilka sekund.',
    returnRestoringAccessTitle: 'Przywracamy Twój dostęp…',
    returnRestoringAccessSub: 'Synchronizujemy Twój plan na tym urządzeniu.',
    returnFailedTitle: 'Już prawie gotowe',
    returnErr402: 'Nie otrzymaliśmy jeszcze potwierdzenia płatności. Jeśli właśnie zapłaciłeś/aś, odczekaj kilka sekund i spróbuj ponownie.',
    returnErrOffline: 'Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie.',
    returnErrGeneric: 'Nie udało się potwierdzić Twojego dostępu. Spróbuj ponownie lub poproś o nowy link.',
    returnRetryBtn: 'Spróbuj ponownie',
    returnMagicLinkBtn: 'Wyślij link dostępu na e-mail',

    // EmbeddedCheckoutModal
    embeddedTitle: 'Bezpieczna płatność',
    embeddedLoading: 'Ładowanie bezpiecznej płatności…',
    embeddedCloseAria: 'Zamknij okno płatności',
    embeddedMountErr: 'Nie udało się załadować formularza płatności. Zamknij to okno i spróbuj ponownie.',

    // WelcomeModal
    welcomeDefaultName: 'Sportowcu',
    welcomeDayLabel: 'Dzień {0}',
    welcomeVipPill: 'Dostęp VIP aktywowany pomyślnie',
    welcomeCongrats: 'Gratulacje, {0}! 🎉',
    welcomeProgramName: 'Pulse30: Wyzwanie 30 Dni',
    welcomeSub: 'Twój spersonalizowany protokół {0} został skalibrowany i zsynchronizowany z Twoim kontem.',
    welcomeCheck1: 'Etap 1 odblokowany: Treningi 1–7',
    welcomeCheck2: 'Trener AI Biomechaniczny aktywny 24/7',
    welcomeCheck3: 'Termiczny Bio-Skaner gotowy',
    welcomeMobileCalloutBefore: 'Zanim zaczniesz:',
    welcomeMobileCalloutIOS: 'zainstaluj ikonę aplikacji Pulse30 na swoim iPhonie w 10 sekund, aby trenować na pełnym ekranie.',
    welcomeMobileCalloutAndroid: 'zainstaluj ikonę aplikacji Pulse30 na swoim telefonie w 10 sekund, aby trenować na pełnym ekranie.',
    welcomeInstallBtn: 'ZAINSTALUJ APLIKACJĘ NA TELEFONIE',
    welcomeSkipBtn: 'Pomiń teraz i zacznij {0}',
    welcomeStartNowBtn: 'ZACZNIJ {0} TERAZ',
    welcomeBackBtn: 'Wstecz',
    welcomeInstallTimePill: 'Instalacja · 10 sek.',
    welcomeInstallTitle: 'Dodaj Pulse30 do ekranu głównego',
    welcomeInstallSub: 'Dzięki temu otworzysz swój codzienny plan 1 dotknięciem — bez szukania w przeglądarce.',
    welcomeInstalledStartBtn: 'JUŻ ZAINSTALOWANO · ZACZNIJ {0}',
    welcomeLaterBrowserBtn: 'Zrób to później · Otwórz w przeglądarce'
  },

  fr: {
    // Billing / Checkout errors
    checkoutErrOffline: 'Pas de connexion Internet. Vérifie ton réseau et réessaie.',
    checkoutErrInvalidBody: 'Vérifie ton nom et ton adresse e-mail.',
    checkoutErrNotConfigured: 'Les paiements sont momentanément en maintenance. Réessaie dans un instant.',
    checkoutErrDefault: 'Impossible d’ouvrir le paiement. Réessaie.',

    // Access view (sign-in & reactivation)
    accessLangLabel: 'Choisir la langue',
    accessTitleNew: 'Accéder à Pulse30',
    accessTitleExpired: 'Ton programme t’attend',
    accessSubNew: 'Déjà inscrit(e) ? Reçois un lien de connexion en 1 clic sur l’adresse e-mail utilisée lors du paiement.',
    accessSubExpired: 'Ton accès n’est pas actif actuellement. Tes entraînements et tes progrès restent sauvegardés.',
    accessEmailLabel: 'Adresse e-mail',
    accessEmailPlaceholder: 'ton@email.fr',
    accessEmailHelp: 'Sans mot de passe : nous envoyons un lien sécurisé en 1 clic à l’e-mail utilisé lors de ton achat.',
    accessPlanLegend: 'Choisis ton offre',
    accessPlanQuarterly: 'Trimestriel — {0}/3 mois (≈ {1}/mois) · Plus populaire',
    accessPlanAnnual: 'Annuel — {0}/an (≈ {1}/mois)',
    accessPlanMonthly: 'Mensuel — {0}/mois',
    accessReactivateBtn: 'Réactiver pour {0}',
    accessReactivateBusy: 'Ouverture du paiement sécurisé…',
    accessConsentRequired: 'Accepte les conditions de renouvellement pour continuer.',
    accessSendLinkNew: 'Envoyer le lien d’accès',
    accessSendLinkExpired: 'J’ai déjà payé — envoyer le lien d’accès',
    accessSendingLink: 'Envoi du lien…',
    accessSentMsg: 'Si {0} possède un abonnement actif, tu recevras un lien d’accès d’ici 1 minute. Vérifie aussi tes spams.',
    accessErrOffline: 'Pas de connexion Internet. Vérifie ton réseau et réessaie.',
    accessErrNotConfigured: 'L’envoi de liens d’accès est momentanément en maintenance. Réessaie dans un instant.',
    accessErrRateLimit: 'Trop de demandes consécutives. Patiente une minute avant de réessayer.',
    accessErrInvalidEmail: 'Saisis une adresse e-mail valide.',
    accessErrGeneric: 'Impossible d’envoyer le lien pour le moment. Réessaie dans un instant.',
    accessNoPlanCta: 'Pas encore de programme — faire le quiz gratuit',

    // CheckoutReturn view
    returnCheckingPaymentTitle: 'Confirmation de ton paiement…',
    returnCheckingPaymentSub: 'Cela ne prend que quelques secondes.',
    returnRestoringAccessTitle: 'Restauration de ton accès…',
    returnRestoringAccessSub: 'Synchronisation de ton programme sur cet appareil.',
    returnFailedTitle: 'Presque terminé',
    returnErr402: 'Nous n’avons pas encore reçu la confirmation du paiement. Si tu viens de payer, attends quelques secondes et réessaie.',
    returnErrOffline: 'Pas de connexion Internet. Vérifie ton réseau et réessaie.',
    returnErrGeneric: 'Impossible de confirmer ton accès. Réessaie ou demande un nouveau lien.',
    returnRetryBtn: 'Réessayer',
    returnMagicLinkBtn: 'Recevoir un lien d’accès par e-mail',

    // EmbeddedCheckoutModal
    embeddedTitle: 'Paiement sécurisé',
    embeddedLoading: 'Chargement du paiement sécurisé…',
    embeddedCloseAria: 'Fermer le paiement',
    embeddedMountErr: 'Impossible de charger le formulaire de paiement sécurisé. Ferme cette fenêtre et réessaie.',

    // WelcomeModal
    welcomeDefaultName: 'Athlète',
    welcomeDayLabel: 'Jour {0}',
    welcomeVipPill: 'Accès VIP activé avec succès',
    welcomeCongrats: 'Bravo, {0} ! 🎉',
    welcomeProgramName: 'Pulse30 : Défi 30 Jours',
    welcomeSub: 'Ton protocole personnalisé {0} a été calibré et synchronisé avec ton compte.',
    welcomeCheck1: 'Phase 1 débloquée : Séances 1 à 7',
    welcomeCheck2: 'Coach IA Biomécanique actif 24h/24',
    welcomeCheck3: 'Bio-Scanner Thermique prêt',
    welcomeMobileCalloutBefore: 'Avant de commencer :',
    welcomeMobileCalloutIOS: 'ajoute l’icône Pulse30 sur ton iPhone en 10 secondes pour t’entraîner en plein écran.',
    welcomeMobileCalloutAndroid: 'ajoute l’icône Pulse30 sur ton téléphone en 10 secondes pour t’entraîner en plein écran.',
    welcomeInstallBtn: 'INSTALLER L’APP SUR TON TÉLÉPHONE',
    welcomeSkipBtn: 'Passer pour l’instant et commencer le {0}',
    welcomeStartNowBtn: 'COMMENCER LE {0} MAINTENANT',
    welcomeBackBtn: 'Retour',
    welcomeInstallTimePill: 'Installation · 10 sec',
    welcomeInstallTitle: 'Ajoute Pulse30 sur ton écran d’accueil',
    welcomeInstallSub: 'Ouvre ton entraînement quotidien en 1 geste — sans le chercher dans le navigateur.',
    welcomeInstalledStartBtn: 'DÉJÀ INSTALLÉE · COMMENCER LE {0}',
    welcomeLaterBrowserBtn: 'Plus tard · Ouvrir dans le navigateur'
  },

  en: {
    // Billing / Checkout errors
    checkoutErrOffline: 'No internet connection. Check your network and try again.',
    checkoutErrInvalidBody: 'Please check your name and email address.',
    checkoutErrNotConfigured: 'Payments are temporarily under maintenance. Please try again shortly.',
    checkoutErrDefault: 'Unable to open checkout. Please try again.',

    // Access view (sign-in & reactivation)
    accessLangLabel: 'Choose language',
    accessTitleNew: 'Sign in to Pulse30',
    accessTitleExpired: 'Your plan is waiting for you',
    accessSubNew: 'Already purchased? Get a 1-click sign-in link sent to the email you used at checkout.',
    accessSubExpired: 'Your access is currently inactive. Your workouts and progress are still safely saved.',
    accessEmailLabel: 'Email',
    accessEmailPlaceholder: 'your@email.com',
    accessEmailHelp: 'No password needed: we send a secure 1-click magic link to your purchase email.',
    accessPlanLegend: 'Choose your plan',
    accessPlanQuarterly: 'Quarterly — {0}/3 months (≈ {1}/month) · Most popular',
    accessPlanAnnual: 'Annual — {0}/year (≈ {1}/month)',
    accessPlanMonthly: 'Monthly — {0}/month',
    accessReactivateBtn: 'Reactivate for {0}',
    accessReactivateBusy: 'Opening secure checkout…',
    accessConsentRequired: 'Please accept the renewal terms to continue.',
    accessSendLinkNew: 'Send access link',
    accessSendLinkExpired: 'I already paid — send access link',
    accessSendingLink: 'Sending link…',
    accessSentMsg: 'If {0} has an active subscription, you will receive an access link within 1 minute. Remember to check your spam folder.',
    accessErrOffline: 'No internet connection. Check your network and try again.',
    accessErrNotConfigured: 'Access link delivery is temporarily under maintenance. Please try again shortly.',
    accessErrRateLimit: 'Too many requests in a row. Wait a minute and try again.',
    accessErrInvalidEmail: 'Enter a valid email address.',
    accessErrGeneric: 'Could not send the link right now. Please try again shortly.',
    accessNoPlanCta: 'No plan yet — take the free quiz',

    // CheckoutReturn view
    returnCheckingPaymentTitle: 'Confirming your payment…',
    returnCheckingPaymentSub: 'This only takes a few seconds.',
    returnRestoringAccessTitle: 'Restoring your access…',
    returnRestoringAccessSub: 'Syncing your plan to this device.',
    returnFailedTitle: 'Almost there',
    returnErr402: 'We haven’t received payment confirmation yet. If you just paid, wait a few seconds and try again.',
    returnErrOffline: 'No internet connection. Check your network and try again.',
    returnErrGeneric: 'We couldn’t verify your access. Try again or request a fresh link.',
    returnRetryBtn: 'Try again',
    returnMagicLinkBtn: 'Email me an access link',

    // EmbeddedCheckoutModal
    embeddedTitle: 'Secure Checkout',
    embeddedLoading: 'Loading secure checkout…',
    embeddedCloseAria: 'Close checkout',
    embeddedMountErr: 'Could not load the secure payment form. Close this window and try again.',

    // WelcomeModal
    welcomeDefaultName: 'Athlete',
    welcomeDayLabel: 'Day {0}',
    welcomeVipPill: 'VIP Access Activated',
    welcomeCongrats: 'Congratulations, {0}! 🎉',
    welcomeProgramName: 'Pulse30: 30-Day Challenge',
    welcomeSub: 'Your personalised {0} protocol has been calibrated and synced to your account.',
    welcomeCheck1: 'Phase 1 Unlocked: Workouts 1 to 7',
    welcomeCheck2: '24/7 Biomechanical AI Coach Active',
    welcomeCheck3: 'Thermal Bio-Scanner Ready',
    welcomeMobileCalloutBefore: 'Before you start:',
    welcomeMobileCalloutIOS: 'add the Pulse30 app icon to your iPhone in 10 seconds to train in full screen.',
    welcomeMobileCalloutAndroid: 'add the Pulse30 app icon to your phone in 10 seconds to train in full screen.',
    welcomeInstallBtn: 'INSTALL APP ON YOUR PHONE',
    welcomeSkipBtn: 'Skip for now and start {0}',
    welcomeStartNowBtn: 'START {0} NOW',
    welcomeBackBtn: 'Back',
    welcomeInstallTimePill: 'Setup · 10 sec',
    welcomeInstallTitle: 'Add Pulse30 to your home screen',
    welcomeInstallSub: 'Open your daily workout with 1 tap — no need to search your browser.',
    welcomeInstalledStartBtn: 'ALREADY INSTALLED · START {0}',
    welcomeLaterBrowserBtn: 'Do this later · Open in browser'
  },

  es: {
    // Billing / Checkout errors
    checkoutErrOffline: 'Sin conexión a internet. Comprueba tu red e inténtalo de nuevo.',
    checkoutErrInvalidBody: 'Comprueba tu nombre y correo electrónico.',
    checkoutErrNotConfigured: 'Los pagos están en mantenimiento temporal. Inténtalo en unos minutos.',
    checkoutErrDefault: 'No se pudo abrir el pago. Inténtalo de nuevo.',

    // Access view (sign-in & reactivation)
    accessLangLabel: 'Elegir idioma',
    accessTitleNew: 'Entrar en Pulse30',
    accessTitleExpired: 'Tu plan te está esperando',
    accessSubNew: '¿Ya compraste? Recibe un enlace de acceso en 1 clic en el correo que usaste al pagar.',
    accessSubExpired: 'Tu acceso no está activo en este momento. Tus entrenamientos y tu progreso siguen guardados.',
    accessEmailLabel: 'Correo electrónico',
    accessEmailPlaceholder: 'tu@email.es',
    accessEmailHelp: 'Sin contraseña: te enviamos un enlace seguro de 1 clic al correo que usaste en la compra.',
    accessPlanLegend: 'Elige tu plan',
    accessPlanQuarterly: 'Trimestral — {0}/3 meses (≈ {1}/mes) · Más popular',
    accessPlanAnnual: 'Anual — {0}/año (≈ {1}/mes)',
    accessPlanMonthly: 'Mensual — {0}/mes',
    accessReactivateBtn: 'Reactivar por {0}',
    accessReactivateBusy: 'Abriendo pago seguro…',
    accessConsentRequired: 'Acepta las condiciones de renovación para continuar.',
    accessSendLinkNew: 'Enviar enlace de acceso',
    accessSendLinkExpired: 'Ya pagué — enviar enlace de acceso',
    accessSendingLink: 'Enviando enlace…',
    accessSentMsg: 'Si {0} tiene una suscripción activa, recibirás un enlace de acceso en 1 minuto. Revisa también la carpeta de spam.',
    accessErrOffline: 'Sin conexión a internet. Comprueba tu red e inténtalo de nuevo.',
    accessErrNotConfigured: 'El envío de enlaces de acceso está en mantenimiento temporal. Inténtalo en unos minutos.',
    accessErrRateLimit: 'Demasiadas solicitudes seguidas. Espera un minuto e inténtalo de nuevo.',
    accessErrInvalidEmail: 'Introduce una dirección de correo electrónico válida.',
    accessErrGeneric: 'No pudimos enviar el enlace ahora. Inténtalo de nuevo en unos minutos.',
    accessNoPlanCta: 'Aún no tengo plan — hacer el quiz gratis',

    // CheckoutReturn view
    returnCheckingPaymentTitle: 'Confirmando tu pago…',
    returnCheckingPaymentSub: 'Solo tarda unos segundos.',
    returnRestoringAccessTitle: 'Restaurando tu acceso…',
    returnRestoringAccessSub: 'Sincronizando tu plan en este dispositivo.',
    returnFailedTitle: 'Casi listo',
    returnErr402: 'Aún no hemos recibido la confirmación del pago. Si acabas de pagar, espera unos segundos e inténtalo de nuevo.',
    returnErrOffline: 'Sin conexión a internet. Comprueba tu red e inténtalo de nuevo.',
    returnErrGeneric: 'No pudimos confirmar tu acceso. Inténtalo de nuevo o pide un enlace nuevo.',
    returnRetryBtn: 'Intentar de nuevo',
    returnMagicLinkBtn: 'Recibir enlace de acceso por correo',

    // EmbeddedCheckoutModal
    embeddedTitle: 'Pago seguro',
    embeddedLoading: 'Cargando el pago seguro…',
    embeddedCloseAria: 'Cerrar pago',
    embeddedMountErr: 'No se pudo cargar el formulario de pago seguro. Cierra esta ventana e inténtalo de nuevo.',

    // WelcomeModal
    welcomeDefaultName: 'Atleta',
    welcomeDayLabel: 'Día {0}',
    welcomeVipPill: 'Acceso VIP activado con éxito',
    welcomeCongrats: '¡Enhorabuena, {0}! 🎉',
    welcomeProgramName: 'Pulse30: Reto 30 Días',
    welcomeSub: 'Tu protocolo personalizado de {0} ha sido calibrado y sincronizado con tu cuenta.',
    welcomeCheck1: 'Fase 1 desbloqueada: Entrenamientos 1 al 7',
    welcomeCheck2: 'Coach IA Biomecánico activo 24/7',
    welcomeCheck3: 'Bio-Escáner Térmico listo',
    welcomeMobileCalloutBefore: 'Antes de empezar:',
    welcomeMobileCalloutIOS: 'instala el icono de la app Pulse30 en tu iPhone en 10 segundos para entrenar a pantalla completa.',
    welcomeMobileCalloutAndroid: 'instala el icono de la app Pulse30 en tu móvil en 10 segundos para entrenar a pantalla completa.',
    welcomeInstallBtn: 'INSTALAR APP EN EL MÓVIL',
    welcomeSkipBtn: 'Saltar por ahora y empezar el {0}',
    welcomeStartNowBtn: 'EMPEZAR EL {0} AHORA',
    welcomeBackBtn: 'Volver',
    welcomeInstallTimePill: 'Instalación · 10 seg',
    welcomeInstallTitle: 'Añade Pulse30 a tu pantalla de inicio',
    welcomeInstallSub: 'Así abres tu entrenamiento diario con 1 toque — sin buscar en el navegador.',
    welcomeInstalledStartBtn: 'YA LA INSTALÉ · EMPEZAR EL {0}',
    welcomeLaterBrowserBtn: 'Hacerlo más tarde · Entrar en el navegador'
  }
}

export function normalizeAccessLang(lang) {
  const code = String(lang || '').trim().toLowerCase().slice(0, 2)
  return SUPPORTED_ACCESS_LANGS.includes(code) ? code : 'pt'
}

export function getAccessText(lang, key, ...args) {
  const code = normalizeAccessLang(lang)
  const dict = ACCESS_TRANSLATIONS[code] || ACCESS_TRANSLATIONS.pt
  let str = dict[key] ?? ACCESS_TRANSLATIONS.pt[key] ?? key
  for (let i = 0; i < args.length; i++) {
    str = str.replaceAll(`{${i}}`, String(args[i] ?? ''))
  }
  return str
}
