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
  { id: 'object', label: '01 / THE OBJECT', start: 0, end: 0.12, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/hero.webp', tone: 'dark', eyebrow: { ko: '하나의 물건', en: 'One object' }, title: { ko: '늘 곁에 있는 것.', en: 'Always with us.' }, className: 'st-scene-object' },
  { id: 'tag', label: '02 / THE TAG', start: 0.12, end: 0.24, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/tag.webp', tone: 'blue', eyebrow: { ko: '작은 시작', en: 'A small start' }, title: { ko: '미리\n준비해두세요.', en: 'Be ready.' }, className: 'st-scene-tag' },
  { id: 'everyday', label: '03 / EVERYDAY', start: 0.24, end: 0.36, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/everyday.webp', tone: 'dark', title: { ko: '다시,\n평범한 하루.', en: 'Back to everyday.' }, className: 'st-scene-everyday' },
  { id: 'lost', label: '04 / LOST', start: 0.36, end: 0.48, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/lost.webp', tone: 'dark', title: { ko: '어느 날,\n사라집니다.', en: 'Until one day.' }, className: 'st-scene-lost' },
  { id: 'found', label: '05 / FOUND', start: 0.48, end: 0.60, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/found.webp', tone: 'dark', eyebrow: { ko: '다음 사람', en: 'The next person' }, title: { ko: '누군가\n발견합니다.', en: 'Someone\nfinds it.' }, className: 'st-scene-found' },
  { id: 'scan', label: '06 / SCAN', start: 0.60, end: 0.72, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/lost.webp', tone: 'blue', title: { ko: '스캔.', en: 'Scan.' }, className: 'st-scene-scan' },
  { id: 'connect', label: '07 / CONNECT', start: 0.72, end: 0.82, tone: 'blue', eyebrow: { ko: '연결이 시작됩니다', en: 'The connection begins' }, title: { ko: '다시\n이어집니다.', en: 'Connected.' }, className: 'st-scene-connect' },
  { id: 'owner', label: '08 / OWNER', start: 0.82, end: 0.90, tone: 'blue', title: { ko: '주인에게\n연결됩니다.', en: 'Back to the owner.' }, className: 'st-scene-owner' },
  { id: 'return', label: '09 / RETURN', start: 0.90, end: 0.96, image: 'https://8328-iqqxlffphf9hmnk295qja-4b30bb67.sg2.manus.computer/assets/landing/return.webp', tone: 'warm', title: { ko: '다시\n돌아오도록.', en: 'Find its way back.' }, className: 'st-scene-return' },
  { id: 'final', label: '10 / FINAL', start: 0.96, end: 1, tone: 'dark', title: { ko: '잃어버린 순간에도,\n다시 만날 수 있도록.', en: 'So lost doesn’t\nhave to mean gone.' }, className: 'st-scene-final' },
]

export const ROUTES = {
  login: '/login',
  order: '/qr-order',
  help: '/help',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
} as const
