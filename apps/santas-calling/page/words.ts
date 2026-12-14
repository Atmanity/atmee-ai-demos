// The recipient's side of the app, in the language the call is in. The order
// form is for the person who sends it, in English.
import type { Language } from '../engine/types.ts';

const en = {
  calling: 'Santa Claus', from: 'North Pole · video call', forName: (n: string) => `is calling ${n}`,
  answer: 'Answer', answerTyping: 'Answer without a microphone', decline: 'Not now',
  grownUp: 'This Santa is an AI character. Children should take the call with a grown-up beside them.',
  mic: 'When your browser asks, allow the microphone so Santa can hear you.',
  placing: ['Ringing the workshop…', 'Santa is putting down his tea…', 'Straightening his hat…', 'Nearly there…'],
  busy: 'Santa is on another call', busyDetail: (s: number) => `Stay here. Trying again in ${s} seconds.`,
  failed: 'The line to the North Pole dropped', failedDetail: 'It usually works the second time.', again: 'Try again',
  used: 'This link has had all its calls', usedDetail: 'Ask whoever sent it for a new one.',
  closed: 'The switchboard is closed for today', closedDetail: 'Santa has taken all his calls. Please try again tomorrow.',
  tapToHear: 'Tap to hear Santa', typeHere: 'Type to Santa…', send: 'Send', mute: 'Mute microphone', unmute: 'Unmute microphone', hangUp: 'Hang up',
  niceList: 'The Nice List', wishes: 'Wish list', noWishes: 'Tell Santa what you wish for', sleigh: 'The sleigh', snow: 'Snow',
  askList: 'Am I on the Nice List?', askSnow: 'Can you make it snow?', askSleigh: 'Where is your sleigh?',
  days: (n: number): string => (n === 1 ? 'day until Christmas' : 'days until Christmas'), tonight: 'Tonight!', today: 'Merry Christmas!', after: 'Resting until next year',
  thanks: (n: string) => `Merry Christmas, ${n}!`, keep: 'Two things to keep from your call.',
  certificate: 'Nice List certificate', save: 'Save', makeVideo: 'Make Santa\'s video', making: 'Santa is recording. This can take a few minutes.',
  videoTitle: 'A goodbye from Santa', videoFailed: 'The video did not come out.', retry: 'Try once more',
  another: 'Send a call to someone else', callAgain: 'Call Santa again',
  certLine: 'is on the Nice List', certFor: 'for this, above all:', certSigned: 'Santa Claus, North Pole',
};
type Words = typeof en;

const zh: Words = {
  calling: '聖誕老公公', from: '北極 · 視訊通話', forName: (n) => `來電找${n}`,
  answer: '接聽', answerTyping: '不用麥克風接聽', decline: '先不要',
  grownUp: '這位聖誕老公公是 AI 角色。小朋友請由大人陪同通話。',
  mic: '瀏覽器詢問時,請允許使用麥克風,聖誕老公公才聽得到你。',
  placing: ['正在接通工作坊…', '聖誕老公公正放下熱茶…', '正在戴好帽子…', '快好了…'],
  busy: '聖誕老公公正在跟別人通話', busyDetail: (s) => `請留在這裡,${s} 秒後會再試一次。`,
  failed: '北極的線路斷了', failedDetail: '通常再試一次就會接通。', again: '再試一次',
  used: '這個連結的通話次數用完了', usedDetail: '請向傳連結給你的人要一個新的。',
  closed: '今天的總機已經休息了', closedDetail: '聖誕老公公今天的電話都講完了,請明天再試。',
  tapToHear: '點一下聽聖誕老公公說話', typeHere: '打字給聖誕老公公…', send: '送出', mute: '關閉麥克風', unmute: '開啟麥克風', hangUp: '掛斷',
  niceList: '好孩子名單', wishes: '願望清單', noWishes: '告訴聖誕老公公你的願望', sleigh: '雪橇', snow: '下雪',
  askList: '我在好孩子名單上嗎?', askSnow: '可以下雪嗎?', askSleigh: '你的雪橇在哪裡?',
  days: () => '天後就是聖誕節', tonight: '就是今晚!', today: '聖誕快樂!', after: '休息到明年',
  thanks: (n) => `${n},聖誕快樂!`, keep: '這通電話留給你的兩份紀念。',
  certificate: '好孩子證書', save: '儲存', makeVideo: '製作聖誕老公公的影片', making: '聖誕老公公正在錄影,可能需要幾分鐘。',
  videoTitle: '聖誕老公公的道別', videoFailed: '影片沒有錄成功。', retry: '再試一次',
  another: '送一通電話給別人', callAgain: '再打給聖誕老公公',
  certLine: '在好孩子名單上', certFor: '最棒的一件事:', certSigned: '聖誕老公公,北極',
};

const ja: Words = {
  calling: 'サンタクロース', from: '北極 · ビデオ通話', forName: (n) => `${n}に電話です`,
  answer: '電話に出る', answerTyping: 'マイクなしで出る', decline: 'あとで',
  grownUp: 'このサンタは AI のキャラクターです。お子さまは大人の方といっしょにお話しください。',
  mic: 'ブラウザにきかれたら、マイクを許可してください。サンタに声が届きます。',
  placing: ['工房を呼び出しています…', 'サンタがお茶を置いています…', '帽子をなおしています…', 'もうすぐです…'],
  busy: 'サンタは別の電話に出ています', busyDetail: (s) => `このままお待ちください。${s} 秒後にもう一度かけます。`,
  failed: '北極との電話が切れました', failedDetail: 'もう一度かけると、たいていつながります。', again: 'もう一度',
  used: 'このリンクの通話はすべて使われました', usedDetail: '送ってくれた人に新しいリンクをもらってください。',
  closed: '今日の受付は終わりました', closedDetail: 'サンタは今日の電話をすべて終えました。また明日おためしください。',
  tapToHear: 'タップしてサンタの声を聞く', typeHere: 'サンタに書く…', send: '送る', mute: 'マイクを切る', unmute: 'マイクを入れる', hangUp: '電話を切る',
  niceList: 'いい子リスト', wishes: 'お願いリスト', noWishes: 'サンタにお願いを教えてね', sleigh: 'そり', snow: '雪',
  askList: 'いい子リストにのってる?', askSnow: '雪を降らせて!', askSleigh: 'そりはどこ?',
  days: () => '日でクリスマス', tonight: '今夜です!', today: 'メリークリスマス!', after: '来年までお休み',
  thanks: (n) => `${n}、メリークリスマス!`, keep: '電話の思い出を、ふたつどうぞ。',
  certificate: 'いい子の証明書', save: '保存', makeVideo: 'サンタのビデオを作る', making: 'サンタが録画しています。数分かかることがあります。',
  videoTitle: 'サンタからのさようなら', videoFailed: 'ビデオを作れませんでした。', retry: 'もう一度ためす',
  another: 'ほかの人に電話を送る', callAgain: 'もう一度サンタに電話する',
  certLine: 'はいい子リストにのっています', certFor: 'いちばんすてきだったこと:', certSigned: 'サンタクロース、北極',
};

export const WORDS: Record<Language, Words> = { en, 'zh-TW': zh, ja };
export type { Words };
