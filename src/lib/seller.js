// Brand & support contact shown in the Terms, Privacy and Support modal.
// Optional legal identifiers (nif, address, sourceUrl) are shown only when filled in.
export const SELLER = {
  name: 'Pulse30 · Lusora',
  nif: '',
  address: '',
  email: 'suporte@lusora.store',
  complaintsUrl: 'https://www.livroreclamacoes.pt',
  sourceUrl: 'https://github.com/nevesteste72-max/pulse30'
}

export const sellerIsFilled = () => Boolean(SELLER.name && SELLER.email)
