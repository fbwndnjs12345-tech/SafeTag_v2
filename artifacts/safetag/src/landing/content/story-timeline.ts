export type StoryScene = {
  id: string
  label: string
  start: number
  end: number
  image?: string
  tone: 'dark' | 'blue' | 'warm'
  title: { ko: string; en: string }
  eyebrow?: { ko: string; en: string }
  className: string
}

export const SCENES: StoryScene[] = [
  { id: 'hero', label: '00 / HERO', start: 0, end: 0.06, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/hero.webp', tone: 'dark', title: { ko: '잃어버려도,\n다시 만날 수 있도록.', en: 'Lost doesn’t\nhave to mean gone.' }, className: 'st-scene-hero' },
  { id: 'object', label: '01 / THE OBJECT', start: 0.06, end: 0.16, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/hero.webp', tone: 'dark', eyebrow: { ko: '하나의 물건', en: 'One object' }, title: { ko: '늘 곁에 있는 것.', en: 'Always with us.' }, className: 'st-scene-object' },
  { id: 'tag', label: '02 / THE TAG', start: 0.16, end: 0.28, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/tag.webp', tone: 'blue', eyebrow: { ko: '작은 시작', en: 'A small start' }, title: { ko: '미리\n준비해두세요.', en: 'Be ready.' }, className: 'st-scene-tag' },
  { id: 'everyday', label: '03 / EVERYDAY', start: 0.28, end: 0.38, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/everyday.webp', tone: 'dark', title: { ko: '다시,\n평범한 하루.', en: 'Back to everyday.' }, className: 'st-scene-everyday' },
  { id: 'lost', label: '04 / LOST', start: 0.38, end: 0.5, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/lost.webp', tone: 'dark', title: { ko: '어느 날,\n사라집니다.', en: 'Until one day.' }, className: 'st-scene-lost' },
  { id: 'found', label: '05 / FOUND', start: 0.5, end: 0.62, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/found.webp', tone: 'dark', eyebrow: { ko: '다음 사람', en: 'The next person' }, title: { ko: '누군가\n발견합니다.', en: 'Someone\nfinds it.' }, className: 'st-scene-found' },
  { id: 'scan', label: '06 / SCAN', start: 0.62, end: 0.74, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/lost.webp', tone: 'blue', title: { ko: '스캔.', en: 'Scan.' }, className: 'st-scene-scan' },
  { id: 'connect', label: '07 / CONNECT', start: 0.74, end: 0.84, tone: 'blue', eyebrow: { ko: '연결이 시작됩니다', en: 'The connection begins' }, title: { ko: '다시\n이어집니다.', en: 'Connected.' }, className: 'st-scene-connect' },
  { id: 'owner', label: '08 / OWNER', start: 0.84, end: 0.92, tone: 'blue', title: { ko: '주인에게\n연결됩니다.', en: 'Back to the owner.' }, className: 'st-scene-owner' },
  { id: 'return', label: '09 / RETURN', start: 0.92, end: 0.97, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/return.webp', tone: 'warm', title: { ko: '다시\n돌아오도록.', en: 'Find its way back.' }, className: 'st-scene-return' },
  { id: 'final', label: '10 / FINAL', start: 0.97, end: 1, tone: 'dark', title: { ko: '잃어버린 순간에도,\n다시 만날 수 있도록.', en: 'So lost doesn’t\nhave to mean gone.' }, className: 'st-scene-final' },
]

export const ROUTES = {
  login: '/login',
  order: '/qr-order',
  help: '/help',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
} as const
