/**
 * Who to call, by country. Every number was read on the linked page on the date below. Check them all again before each
 * release, and change `CHECKED` only after doing so. A country that is not here gets the worldwide directory.
 */
export const CHECKED = '2026-12-24'

export interface Line { name: string; note: string; call?: string; text?: string; web?: string }
export interface Country { code: string; name: string; emergency: string; lines: Line[]; sources: string[] }

export const COUNTRIES: Country[] = [
  {
    code: 'AU', name: 'Australia', emergency: '000',
    lines: [
      { name: '1800RESPECT', note: 'Domestic, family and sexual violence. Day and night. You can also text 0458 737 732.', call: '1800 737 732' },
      { name: 'Lifeline', note: 'If you are thinking about suicide or are in crisis. Day and night.', call: '13 11 14' },
    ],
    sources: ['https://www.healthdirect.gov.au/partners/1800respect', 'https://www.lifeline.org.au/131114'],
  },
  {
    code: 'CA', name: 'Canada', emergency: '911',
    lines: [
      { name: 'ShelterSafe', note: 'A map of shelters and their crisis lines, by province.', web: 'https://sheltersafe.ca' },
      { name: 'Hope for Wellness', note: 'For Indigenous people. Day and night.', call: '1-855-242-3310' },
      { name: 'Suicide Crisis Helpline', note: 'Call or text. Day and night.', call: '988' },
    ],
    sources: ['https://www.canada.ca/en/women-gender-equality/gender-based-violence/get-help-now.html'],
  },
  {
    code: 'IN', name: 'India', emergency: '112',
    lines: [
      { name: 'Women Helpline', note: 'The national helpline for women.', call: '181' },
      { name: 'National Commission for Women', note: 'Counsellors for women over 18. Day and night.', call: '14490' },
      { name: 'Tele-MANAS', note: 'Mental health support for anyone. Day and night.', call: '14416' },
    ],
    sources: ['https://www.ncw.gov.in/other-useful-helplines/', 'https://www.ncw.gov.in/ncw-cells/ncw-women-helpline/', 'https://dhubri-mch.assam.gov.in/services/tele-manas-call-14416-24%C3%977-mental-health-helpline'],
  },
  {
    code: 'IE', name: 'Ireland', emergency: '112 or 999',
    lines: [
      { name: "Women's Aid", note: 'Free. Day and night.', call: '1800 341 900' },
      { name: 'Samaritans', note: 'If you are struggling to cope. Free, day and night.', call: '116 123' },
    ],
    sources: ['https://www.womensaid.ie/get-help/talk-to-us/', 'https://samaritans.org/how-we-can-help/contact-samaritan/talk-us-phone/'],
  },
  {
    code: 'NZ', name: 'New Zealand', emergency: '111',
    lines: [
      { name: "Women's Refuge", note: 'Day and night.', call: '0800 733 843' },
      { name: 'Are You OK', note: 'A trained counsellor, for anyone. Day and night.', call: '0800 456 450' },
      { name: 'Need to talk?', note: 'Mental health support. Call or text.', call: '1737' },
    ],
    sources: ['https://www.areyouok.org.nz/get-support/family-violence-services/', 'https://findahelpline.com/organizations/1737-need-to-talk'],
  },
  {
    code: 'GB', name: 'United Kingdom', emergency: '999',
    lines: [
      { name: 'National Domestic Abuse Helpline', note: 'England. Run by Refuge, free and confidential.', call: '0808 2000 247' },
      { name: 'Domestic Abuse and Forced Marriage Helpline', note: 'Scotland.', call: '0800 027 1234' },
      { name: 'Live Fear Free', note: 'Wales. Day and night.', call: '0808 80 10 100' },
      { name: 'Domestic and Sexual Abuse Helpline', note: 'Northern Ireland.', call: '0808 802 1414' },
      { name: "Men's Advice Line", note: 'For men, across the UK.', call: '0808 801 0327' },
      { name: 'Samaritans', note: 'If you are struggling to cope. Free, day and night.', call: '116 123' },
    ],
    sources: ['https://www.gov.uk/domestic-abuse-support', 'https://samaritans.org/how-we-can-help/contact-samaritan/talk-us-phone/'],
  },
  {
    code: 'US', name: 'United States', emergency: '911',
    lines: [
      { name: 'National Domestic Violence Hotline', note: 'You can also text START to 88788.', call: '1-800-799-7233' },
      { name: '988 Suicide & Crisis Lifeline', note: 'Call or text, if you are in crisis.', call: '988' },
    ],
    sources: ['https://www.thehotline.org/?p=4845', 'https://www.usa.gov/features/the-988-lifeline-and-other-mental-health-services'],
  },
]

/** A free directory of helplines in more than 180 countries and territories. */
export const EVERYWHERE: Line = { name: 'Find A Helpline', note: 'Free helplines for abuse and violence in more than 180 countries.', web: 'https://findahelpline.com/topics/abuse-domestic-violence' }

const ZONES: Record<string, string> = { 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/London': 'GB', 'Europe/Belfast': 'GB', 'Europe/Dublin': 'IE', 'Pacific/Auckland': 'NZ', 'Pacific/Chatham': 'NZ' }
const CANADA = /^America\/(Toronto|Vancouver|Montreal|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay)$/
const USA = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage|Boise|Juneau|Indiana\/.+|Kentucky\/.+)|Pacific\/Honolulu)$/

/** A first guess from the clock on this device, which says more about where someone is than its language does. */
export function guessCountry(timezone: string): string {
  if (ZONES[timezone]) return ZONES[timezone]
  if (timezone.startsWith('Australia/')) return 'AU'
  if (CANADA.test(timezone)) return 'CA'
  if (USA.test(timezone)) return 'US'
  return ''
}
