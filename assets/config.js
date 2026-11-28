/*
 * USTAWIENIA REKLAM I LINKÓW PARTNERSKICH – jedyny plik do edycji.
 *
 *  - Linki pokazują się tylko pod wynikiem limitu, w ramce „Gdy przekroczysz limit” (maks. 2).
 *  - Wpis z pustym url ("") nie jest pokazywany.
 *  - Akceptowane są tylko adresy zaczynające się od https:// (inne są ignorowane).
 *  - BUYCOFFEE_URL musi zaczynać się od https://buycoffee.to/ (pusty = przyciski ukryte).
 *  - Błąd składni w tym pliku nie psuje strony – znikają tylko linki.
 *  - Nie wpisuj tu haseł, kluczy API ani danych osobowych – ten plik jest publiczny.
 */
window.DN_CONFIG = {
  AFFILIATES: [
    { id: 'fakturownia', text: 'Przekraczasz limit? Program do faktur – Fakturownia', url: '' },
    { id: 'ifirma', text: 'Księgowość online po założeniu firmy – ifirma', url: '' }
  ],

  BUYCOFFEE_URL: ''
};
