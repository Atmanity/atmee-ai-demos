// The child's side of the app, in the language the call is in. The form is
// for the grown-up, in English.
import type { Language } from '../engine/types.ts';

const en = {
  calling: 'Santa Claus', hello: (n: string) => `Hello, ${n}!`, invite: 'Santa is at his workshop. Ring him whenever you are ready.',
  ring: 'Call Santa', ringTyping: 'Call without a microphone', left: (n: number): string => (n === 1 ? '1 call left' : `${n} calls left`),
  grownUp: 'This Santa is an AI character. Children should call with a grown-up beside them. Your grown-up can read what you and Santa say.',
  mic: 'When your browser asks, allow the microphone so Santa can hear you.',
  placing: ['Ringing the workshop…', 'Santa is putting down his tea…', 'Straightening his hat…', 'Nearly there…'],
  busy: 'Santa is on another call', busyDetail: (s: number) => `Stay here. Trying again in ${s} seconds.`,
  failed: 'The line to the North Pole dropped', failedDetail: 'It usually works the second time.', again: 'Try again',
  used: 'Santa is feeding the reindeer', usedDetail: 'You had a lovely talk with him. Merry Christmas!',
  resting: 'Santa is asleep', restingDetail: (from: number) => `He is back at his phone at ${from % 12 || 12} ${from < 12 ? 'in the morning' : 'in the afternoon'}.`,
  closed: 'Santa has gone to bed', closedDetail: 'He had a very busy day. Try again tomorrow.',
  tapToHear: 'Tap to hear Santa', typeHere: 'Type to Santa…', send: 'Send', mute: 'Mute microphone', unmute: 'Unmute microphone', hangUp: 'Hang up',
  niceList: 'The Nice List', wishes: 'Wish list', noWishes: 'Tell Santa what you wish for', sleigh: 'The sleigh', snow: 'Snow',
  askList: 'Am I on the Nice List?', askSnow: 'Can you make it snow?', askSleigh: 'Where is your sleigh?',
  days: (n: number): string => (n === 1 ? 'day until Christmas' : 'days until Christmas'), tonight: 'Tonight!', today: 'Merry Christmas!', after: 'Resting until next year',
  thanks: (n: string) => `Merry Christmas, ${n}!`, keep: 'Two things to keep from your call.',
  certificate: 'Nice List certificate', save: 'Save', makeVideo: 'Make Santa\'s video', making: 'Santa is recording. This can take a few minutes.',
  videoTitle: 'A goodbye from Santa', videoFailed: 'The video did not come out.', retry: 'Try once more',
  callAgain: 'Call Santa again',
  certLine: 'is on the Nice List', certFor: 'for this, above all:', certSigned: 'Santa Claus, North Pole',
};
type Words = typeof en;

const zh: Words = {
  calling: '聖誕老公公', hello: (n) => `${n},你好!`, invite: '聖誕老公公在工作坊裡。準備好了就打給他吧。',
  ring: '打給聖誕老公公', ringTyping: '不用麥克風打電話', left: (n) => `還可以打 ${n} 次`,
  grownUp: '這位聖誕老公公是 AI 角色。小朋友請由大人陪同通話。你的大人可以看到你和聖誕老公公說了什麼。',
  mic: '瀏覽器詢問時,請允許使用麥克風,聖誕老公公才聽得到你。',
  placing: ['正在接通工作坊…', '聖誕老公公正放下熱茶…', '正在戴好帽子…', '快好了…'],
  busy: '聖誕老公公正在跟別人通話', busyDetail: (s) => `請留在這裡,${s} 秒後會再試一次。`,
  failed: '北極的線路斷了', failedDetail: '通常再試一次就會接通。', again: '再試一次',
  used: '聖誕老公公去餵馴鹿了', usedDetail: '他跟你聊得很開心。聖誕快樂!',
  resting: '聖誕老公公在睡覺', restingDetail: (from) => `他${from < 12 ? '早上' : '下午'} ${from % 12 || 12} 點會回到電話旁。`,
  closed: '聖誕老公公去睡了', closedDetail: '他今天好忙。明天再打給他吧。',
  tapToHear: '點一下聽聖誕老公公說話', typeHere: '打字給聖誕老公公…', send: '送出', mute: '關閉麥克風', unmute: '開啟麥克風', hangUp: '掛斷',
  niceList: '好孩子名單', wishes: '願望清單', noWishes: '告訴聖誕老公公你的願望', sleigh: '雪橇', snow: '下雪',
  askList: '我在好孩子名單上嗎?', askSnow: '可以下雪嗎?', askSleigh: '你的雪橇在哪裡?',
  days: () => '天後就是聖誕節', tonight: '就是今晚!', today: '聖誕快樂!', after: '休息到明年',
  thanks: (n) => `${n},聖誕快樂!`, keep: '這通電話留給你的兩份紀念。',
  certificate: '好孩子證書', save: '儲存', makeVideo: '製作聖誕老公公的影片', making: '聖誕老公公正在錄影,可能需要幾分鐘。',
  videoTitle: '聖誕老公公的道別', videoFailed: '影片沒有錄成功。', retry: '再試一次',
  callAgain: '再打給聖誕老公公',
  certLine: '在好孩子名單上', certFor: '最棒的一件事:', certSigned: '聖誕老公公,北極',
};

const ja: Words = {
  calling: 'サンタクロース', hello: (n) => `${n}、こんにちは!`, invite: 'サンタは工房にいます。じゅんびができたら、電話してね。',
  ring: 'サンタに電話する', ringTyping: 'マイクなしで電話する', left: (n) => `あと ${n} 回`,
  grownUp: 'このサンタは AI のキャラクターです。お子さまは大人の方といっしょにお話しください。お話の内容は、おうちの人が読めます。',
  mic: 'ブラウザにきかれたら、マイクを許可してください。サンタに声が届きます。',
  placing: ['工房を呼び出しています…', 'サンタがお茶を置いています…', '帽子をなおしています…', 'もうすぐです…'],
  busy: 'サンタは別の電話に出ています', busyDetail: (s) => `このままお待ちください。${s} 秒後にもう一度かけます。`,
  failed: '北極との電話が切れました', failedDetail: 'もう一度かけると、たいていつながります。', again: 'もう一度',
  used: 'サンタはトナカイにごはんをあげています', usedDetail: 'お話しできて、うれしかったよ。メリークリスマス!',
  resting: 'サンタはおやすみ中です', restingDetail: (from) => `${from < 12 ? '朝' : '午後'} ${from % 12 || 12} 時に、電話のところにもどります。`,
  closed: 'サンタはもうねています', closedDetail: '今日はとてもいそがしかったのです。また明日かけてね。',
  tapToHear: 'タップしてサンタの声を聞く', typeHere: 'サンタに書く…', send: '送る', mute: 'マイクを切る', unmute: 'マイクを入れる', hangUp: '電話を切る',
  niceList: 'いい子リスト', wishes: 'お願いリスト', noWishes: 'サンタにお願いを教えてね', sleigh: 'そり', snow: '雪',
  askList: 'いい子リストにのってる?', askSnow: '雪を降らせて!', askSleigh: 'そりはどこ?',
  days: () => '日でクリスマス', tonight: '今夜です!', today: 'メリークリスマス!', after: '来年までお休み',
  thanks: (n) => `${n}、メリークリスマス!`, keep: '電話の思い出を、ふたつどうぞ。',
  certificate: 'いい子の証明書', save: '保存', makeVideo: 'サンタのビデオを作る', making: 'サンタが録画しています。数分かかることがあります。',
  videoTitle: 'サンタからのさようなら', videoFailed: 'ビデオを作れませんでした。', retry: 'もう一度ためす',
  callAgain: 'もう一度サンタに電話する',
  certLine: 'はいい子リストにのっています', certFor: 'いちばんすてきだったこと:', certSigned: 'サンタクロース、北極',
};

export const WORDS: Record<Language, Words> = { en, 'zh-TW': zh, ja };
export type { Words };
