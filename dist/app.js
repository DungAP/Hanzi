'use strict';
const levels = [['1',300],['2',200],['3',500],['4',1000],['5',1600],['6',1800],['7-9',5600]];
const parts = {'n.':'Danh từ','v.':'Động từ','adj.':'Tính từ','adv.':'Phó từ','pron.':'Đại từ','num.':'Số từ','m.w.':'Lượng từ','part.':'Trợ từ','prep.':'Giới từ','conj.':'Liên từ','interj.':'Thán từ','pref.':'Tiền tố','suff.':'Hậu tố','onom.':'Từ tượng thanh'};
const size = 20;
const byId = id => document.getElementById(id);
const displayLevel = level => 'HSK ' + level.replace('-', '–');
const number = value => value.toLocaleString('vi-VN');
const plain = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g,'d');
const state = {level:'1', group:'', savedOnly:false, page:1, rows:[], cache:new Map(), study:{vi:[],lessons:{}}, request:0};
let saved;
try { saved = new Set(JSON.parse(localStorage.getItem('hanzi.saved') || '[]')); }
catch { saved = new Set(); }

const themes = {
  'Gia đình': '爸爸 弟弟 儿子 哥哥 孩子 家 家人 姐姐 妈妈 妹妹 女儿',
  'Ăn uống':'包子 杯子 菜 茶 吃 饭 饭店 喝 鸡蛋 饺子 米饭 面包 面条儿 牛奶 苹果 水 水果 午饭 晚饭 早饭 做饭',
  'Đi lại':'车 出租车 到 飞机 回 火车 开车 来 去 坐',
  'Giao tiếp':'吧 不客气 不要 打电话 对不起 叫 吗 没关系 没事 呢 你好 请 请问 喂 谢谢 再见',
  'Học tập':'大学 大学生 读 读书 汉语 汉字 课 老师 上课 上学 书 同学 下课 小学 小学生 写 学 学生 学习 学校 中文 中学 中学生 字',
  'Thời gian':'白天 点 分钟 今年 今天 明年 明天 年 去年 日 上午 时候 时间 天 晚 晚上 下午 小时 星期 星期日 星期天 月 早 早上 中午 昨天',
  'Sức khỏe':'病 看病 生病 医生 医院',
  'Mua sắm':'超市 店 贵 买 卖 便宜 钱 商店 书店 元',
  'Công việc':'公司 工作 上班 下班',
  'Sinh hoạt':'起床 睡 睡觉 休息 穿 衣服 房间 桌子 椅子',
  'Sở thích':'唱 歌 电影 电视 玩',
  'Địa điểm':'边 后 里 那边 那里 那儿 前 上 外 外边 下 在 这边 这里 这儿',
  'Thời tiết':'冷 热 天气 下雨 雪 雨',
  'Cảm xúc':'爱 高兴 喜欢 想 觉得',
  'Con người':'大家 男 男朋友 女 女朋友 女士 朋友 人 我 我们 你 你们 您 他 它 她 他们 它们 她们 先生 小朋友'
};
const themeByWord = new Map(Object.entries(themes).flatMap(([theme, words]) => words.split(' ').map(word => [word, theme])));
const tagList = row => row[5].split('/').map(part => parts[part] || part).filter(Boolean);
function groupsFor(row) {
  const theme = state.study.lessons[row[0]]?.[0] || (row[1] === '1' ? themeByWord.get(row[2]) : '');
  return [...new Set([theme, ...tagList(row)].filter(Boolean))].length ? [...new Set([theme, ...tagList(row)].filter(Boolean))] : ['Cụm từ và mục khác'];
}
function create(tag, value, className) {
  const item = document.createElement(tag);
  if (value != null) item.textContent = value;
  if (className) item.className = className;
  return item;
}
function button(label, action, className, pressed) {
  const item = create('button', label, className);
  item.type = 'button';
  item.onclick = action;
  if (pressed != null) item.setAttribute('aria-pressed', pressed);
  return item;
}
async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Không tải được dữ liệu.');
  return response.json();
}
async function rowsFor(level) {
  if (!state.cache.has(level)) state.cache.set(level, await read('./hsk-' + level + '.json'));
  return state.cache.get(level);
}
async function select(level, savedOnly = false) {
  const request = ++state.request;
  state.level = level;
  state.savedOnly = savedOnly;
  state.group = '';
  state.page = 1;
  state.rows = [];
  render();
  byId('notice').textContent = 'Đang tải từ vựng…';
  try {
    const rows = savedOnly ? (await Promise.all(levels.map(([key]) => rowsFor(key)))).flat() : await rowsFor(level);
    if (request !== state.request) return;
    state.rows = rows;
    byId('notice').textContent = '';
    render();
  } catch {
    if (request !== state.request) return;
    byId('notice').textContent = 'Không tải được từ vựng. Hãy chọn lại cấp độ để thử lại.';
  }
}
function speak(word) {
  if (!('speechSynthesis' in window)) {
    byId('notice').textContent = 'Trình duyệt này không hỗ trợ đọc thành tiếng.';
    return;
  }
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = 'zh-CN';
  const voice = speechSynthesis.getVoices().find(item => /^(zh[-_]CN|cmn)/i.test(item.lang));
  if (voice) utterance.voice = voice;
  utterance.rate = .85;
  utterance.onerror = event => {
    if (!['interrupted','canceled'].includes(event.error)) byId('notice').textContent = 'Thiết bị chưa phát được giọng tiếng Trung.';
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}
function toggleSaved(id, control) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try { localStorage.setItem('hanzi.saved', JSON.stringify([...saved])); }
  catch { byId('notice').textContent = 'Trình duyệt chỉ giữ từ đã lưu trong phiên này.'; }
  if (state.savedOnly) render();
  else {
    control.textContent = saved.has(id) ? '★' : '☆';
    control.setAttribute('aria-pressed', saved.has(id));
  }
}
function card(row) {
  const [id, level, word, pinyin, english] = row;
  const lesson = state.study.lessons[id];
  const vietnamese = lesson?.[1] || state.study.vi[id - 1];
  const article = create('article', null, 'card');
  const entry = create('div');
  const headline = create('div', null, 'word-head');
  const han = create('h3', word, 'word');
  han.lang = 'zh-Hans';
  const actions = create('div', null, 'actions');
  const listen = button('♪', () => speak(word), 'icon');
  listen.title = 'Nghe ' + word;
  listen.setAttribute('aria-label', listen.title);
  const mark = button(saved.has(id) ? '★' : '☆', () => toggleSaved(id, mark), 'icon', saved.has(id));
  mark.title = 'Lưu từ ' + word;
  mark.setAttribute('aria-label', mark.title);
  actions.append(listen, mark);
  headline.append(han, actions);
  entry.append(headline, create('p', pinyin, 'pinyin'));
  if (vietnamese) entry.append(create('p', vietnamese, 'gloss'));
  else entry.append(create('p', 'Nghĩa tiếng Anh · ' + english, 'english'));
  const meta = create('div', null, 'meta');
  for (const tag of (state.savedOnly ? [displayLevel(level), ...groupsFor(row)] : groupsFor(row))) meta.append(create('span', tag, 'tag'));
  entry.append(meta);
  article.append(entry);
  const detail = create('div');
  if (lesson) {
    const example = create('div', null, 'example');
    const chinese = create('p', lesson[2], 'zh');
    chinese.lang = 'zh-Hans';
    example.append(create('span','Ví dụ','label'), chinese, create('p',lesson[3],'translation'));
    const note = create('p', null, 'note');
    note.append(create('strong','Cách dùng · '), document.createTextNode(lesson[4]));
    detail.append(example, note);
  } else {
    detail.append(create('p', vietnamese ? 'Đang bổ sung ví dụ và cách dùng.' : 'Đang bổ sung nghĩa tiếng Việt, ví dụ và cách dùng.', 'missing'));
  }
  article.append(detail);
  return article;
}
function render() {
  const source = state.rows.filter(row => !state.savedOnly || saved.has(row[0]));
  const complete = byId('complete').checked;
  const query = plain(byId('search').value.trim());
  const available = source.filter(row => (!complete || state.study.lessons[row[0]]) &&
    (!query || [row[2],row[3],row[4],state.study.lessons[row[0]]?.[1] || state.study.vi[row[0]-1] || ''].some(value => plain(value).includes(query))));
  const counts = new Map();
  for (const row of available) for (const group of groupsFor(row)) counts.set(group, (counts.get(group) || 0) + 1);
  const shown = available.filter(row => !state.group || groupsFor(row).includes(state.group));
  const last = Math.max(1, Math.ceil(shown.length / size));
  state.page = Math.min(state.page,last);
  byId('title').textContent = state.savedOnly ? 'Từ đã lưu' : 'Từ vựng ' + displayLevel(state.level);
  byId('count').textContent = number(shown.length) + ' từ' + (state.group ? ' · ' + state.group : '');
  byId('coverage').textContent = number(source.filter(row => state.study.lessons[row[0]]).length) + ' / ' + number(source.length) + ' từ có ví dụ và cách dùng';
  byId('saved').setAttribute('aria-pressed', state.savedOnly);
  byId('levels').replaceChildren(...levels.map(([level, total]) => {
    const item = button(null, () => select(level), 'level', !state.savedOnly && state.level === level);
    item.append(create('strong',displayLevel(level)),create('small',number(total) + ' từ'));
    return item;
  }));
  const items = [['',available.length], ...[...counts].sort((a,b) => a[0].localeCompare(b[0],'vi'))];
  if (state.group && !counts.has(state.group)) items.push([state.group,0]);
  byId('groups').replaceChildren(...items.map(([group,total]) => {
    const item = button(null, () => { state.group = group; state.page = 1; render(); },'group',state.group === group);
    item.append(create('span',group || 'Tất cả'),create('span',number(total)));
    return item;
  }));
  byId('cards').replaceChildren(...(shown.length ? shown.slice((state.page - 1) * size,state.page * size).map(card) :
    [create('p',state.savedOnly && !source.length ? 'Chưa có từ đã lưu. Chọn ngôi sao bên cạnh một từ để lưu.' : 'Không có từ phù hợp với bộ lọc hiện tại.','empty')]));
  byId('pages').replaceChildren();
  if (last > 1) {
    const move = delta => {
      state.page += delta;
      render();
      byId('title').scrollIntoView({block:'start'});
    };
    const previous = button('Trang trước',() => move(-1));
    const next = button('Trang sau',() => move(1));
    previous.disabled = state.page === 1;
    next.disabled = state.page === last;
    byId('pages').append(previous,create('span',state.page + ' / ' + last),next);
  }
}
byId('saved').onclick = () => select(state.level, !state.savedOnly);
for (const id of ['search','complete']) byId(id).addEventListener('input',() => {state.group = '';state.page = 1;render();});
read('./study.json').then(value => {state.study = value; return select('1');}).catch(() => {
  byId('notice').textContent = 'Không tải được dữ liệu bài học. Hãy tải lại trang.';
});
