import { randomBytes } from 'crypto';
import { prisma } from './prisma';
import bcrypt from 'bcrypt';

const DEBATES = [
  { category: 'household', thesis: 'В многоквартирных домах стоит запретить шумный ремонт по выходным', defender: ['Выходные — единственное время, когда большинство людей дома. Соседу с перфоратором это удобно, а всем остальным приходится выбирать между сном и поездкой из квартиры.', 'Я не предлагаю запретить ремонт совсем: будни до вечера остаются. Речь о нескольких часах покоя, которые нужны семьям с детьми и тем, кто работает посменно.', 'Правила тишины уже ограничивают ночной шум. Расширить их на раннее утро выходных проще и справедливее, чем каждый раз выяснять отношения на лестничной площадке.'], attacker: ['Но у многих работа заканчивается поздно, и будни для ремонта не подходят. Полный запрет на выходные может растянуть простой ремонт на месяцы.', 'Можно установить короткое дневное окно, например с полудня до четырёх, и заранее предупреждать соседей. Это компромисс, а не право шуметь с утра до ночи.', 'Тогда спор не о запрете ремонта, а о расписании и предупреждении — с этим я согласен. Но без ясных часов «предупредил соседей» часто превращается в формальность.'], winner: 'attacker' },
  { category: 'science', thesis: 'Городу выгоднее развивать общественный транспорт, чем расширять дороги', defender: ['Новая полоса сначала ускоряет поездки, но затем привлекает больше машин. Через несколько лет пробка возвращается, только места под неё занято больше.', 'Автобусная полоса перевозит людей плотнее, чем ряд автомобилей. Если сделать пересадки удобными и соблюдать расписание, часть жителей сама выберет транспорт.', 'Расширение дорог всё ещё полезно для безопасности и доставки. Но выдавать его за решение пробок — значит игнорировать спрос, который дополнительная полоса создаёт.'], attacker: ['В пригородах люди живут далеко от остановок и возят детей или инструменты. Для них автомобиль не прихоть, и один автобусный маршрут не заменит гибкость машины.', 'Вы правы насчёт пригородов, но городская дорога забита прежде всего поездками, для которых есть альтернатива. Быстрый автобус помогает и тем, кто всё равно едет на машине: часть потока уходит.', 'Однако автобусная полоса без частых маршрутов только отнимает место. Сначала нужен работающий транспорт, иначе обещание будущего спроса звучит слишком оптимистично.'], winner: 'defender' },
  { category: 'it', thesis: 'Школам полезнее учить цифровой гигиене, чем запрещать смартфоны', defender: ['Запрет не объясняет, почему нельзя сообщать незнакомцам адрес или переходить по подозрительной ссылке. После уроков ребёнок снова остаётся с телефоном один на один.', 'Практические правила — приватность аккаунта, проверка источников и просьба о помощи — работают не только в школьном классе, но и дома.', 'Я не против убирать телефоны во время контрольной. Но постоянный запрет подменяет навык самоконтроля и не защищает от цифровых рисков вне школы.'], attacker: ['Дети отвлекаются даже на телефон в кармане, а учителю трудно одновременно вести урок и проверять, кто действительно слушает.', 'Согласен, на конкретном уроке устройства можно убрать. Но тотальный запрет не учит отличать отвлечение от полезного применения, например поиска источника по заданию.', 'Тогда разумно разделить ситуации: хранить телефоны во время объяснения, а на специально отведённых заданиях использовать их с правилами безопасности. Это лучше, чем запрет без обучения.'], winner: 'attacker' },
  { category: 'food', thesis: 'Кофейням стоит предлагать скидку тем, кто приходит со своей кружкой', defender: ['Одноразовый стакан используется несколько минут, а потом становится отходом. Даже небольшая скидка напоминает о многоразовой альтернативе и делает её привычнее.', 'Кафе может принимать свою кружку по санитарным правилам: не касаться ею кофемашины и наливать напиток через бариста в чистую зону.', 'Скидка не решит проблему упаковки целиком, но это простой шаг, который не требует от клиента менять заказ или вкус напитка.'], attacker: ['Скидка оплачивается из выручки кафе, а мыть кружку и проверять её чистоту тоже приходится персоналу. Небольшой бизнес может потерять на этом больше, чем сэкономит.', 'Проверка гигиены действительно важна. Поэтому кафе должно иметь право отказать грязной кружке, а скидку считать только там, где процесс организован безопасно.', 'Но если скидка едва заметна, посетитель не станет носить кружку. Возможно, разумнее сначала убрать платные стаканы из автоматической выдачи, а не обещать символическую экономию.'], winner: 'defender' },
  { category: 'games-movies', thesis: 'Экранизации книг не обязаны дословно повторять оригинал', defender: ['Роман и фильм рассказывают разными средствами: внутренний монолог на экране часто превращается в затянутую закадровую речь.', 'Удачная экранизация сохраняет конфликт и характеры, но может менять порядок событий. Иначе режиссёр рискует получить пересказ глав, а не самостоятельный фильм.', 'Изменения можно критиковать, если они обедняют историю. Но само несовпадение с текстом ещё не делает экранизацию плохой.'], attacker: ['Тогда под тем же названием можно выпустить почти любую историю. Зритель ожидает увидеть хотя бы ключевые эпизоды и мотивацию персонажей.', 'Это справедливо: название создаёт ожидание. Поэтому адаптация должна объяснять крупные изменения, а не просто заменять героя похожим персонажем с другим выбором.', 'Я готов принять перестановку сцен, но если меняется смысл решающего поступка героя, это уже спорная интерпретация. Верность духу важнее буквальности, но у неё тоже есть предел.'], winner: 'attacker' },
  { category: 'sports', thesis: 'Детские спортивные секции должны ставить здоровье выше ранних побед', defender: ['В погоне за медалями детям иногда дают чрезмерную нагрузку и стыдят за отдых. Травма может надолго отбить желание заниматься спортом.', 'Тренер отвечает не только за таблицу соревнований: техника, сон и постепенное увеличение нагрузки влияют на то, сможет ли ребёнок продолжать через год.', 'Соревнования полезны, если учат справляться с поражением. Но результат одного турнира не оправдывает игнорирование боли и восстановления.'], attacker: ['Без понятных целей трудно оценить прогресс. Соревнования помогают ребёнку собраться и понять, над чем работать дальше.', 'Цель и победа — не одно и то же. Можно ставить личные ориентиры и обсуждать технику, не обещая каждому медаль и не тренируясь через травму.', 'Тут мы согласны: состязание мотивирует, пока здоровье и удовольствие не становятся разменной монетой. Вопрос в том, умеет ли тренер вовремя остановить нагрузку.'], winner: 'defender' },
  { category: 'philosophy', thesis: 'Городам нужно сохранять старые здания даже ценой более медленной застройки', defender: ['Старый дом — не только фасад, но и часть городской памяти. После сноса восстановить его контекст уже невозможно, даже если построить точную копию.', 'При этом сохранение не означает оставить дом аварийным. Иногда дешевле приспособить его под жильё или общественные пространства, чем начинать строительство с нуля.', 'Если каждое здание объявить неприкосновенным, город перестанет решать жилищную проблему. Нужны критерии ценности и оценка того, можно ли встроить дом в новую застройку.'], attacker: ['Согласен насчёт критериев. Но статус памятника не должен автоматически блокировать доступное жильё, особенно если здание опасно и восстановление несоразмерно дорого.', 'Цена сноса тоже включает потерю общественного пространства и идентичности района. Сравнивать нужно весь жизненный цикл проекта, а не только смету застройщика.', 'Если обследование подтверждает риск обрушения, сохранение фасада любой ценой может быть опасным. Решение должно учитывать жителей дома, а не только привлекательность центра для туристов.'], winner: 'defender' },
  { category: 'music', thesis: 'Музыкальные стриминги должны лучше объяснять, как распределяются выплаты артистам', defender: ['Слушателю трудно понять, почему популярность песни не равна доходу конкретного музыканта. Платформам стоит публиковать понятный расчёт выплат.', 'Даже если выплаты зависят от общего пула и договора с лейблом, сервис может объяснить формулу и показать артисту статистику по прослушиваниям.', 'Прозрачность не гарантирует всем музыкантам большой доход. Но она позволяет проверить расчёты и предметно обсуждать условия контракта.'], attacker: ['Платформа не контролирует все договоры: долю могут получить лейбл, издатель и дистрибьютор. Один универсальный калькулятор создаст ложное ожидание точной суммы.', 'Поэтому нужно показывать диапазон и перечислять факторы, а не обещать конкретную выплату за каждый запуск. Сложность модели — причина объяснять её, а не скрывать.', 'И всё же без сопоставимых данных артист не поймёт, дело в формуле сервиса или в его контракте. Общая отчётность нужна хотя бы на уровне платформы и правообладателя.'], winner: 'attacker' },
];

const SPECTATOR_MESSAGES = [
  '🔥 Жёстко зашёл!', 'Слабый аргумент...', '👏 Браво!',
  'Он его уничтожил!', 'Ну такое...', 'Красиво разложил!',
  'Попкорн готов 🍿', 'А можно без перехода на личности?',
  'Оба правы по-своему', 'Защитник сильнее!', 'Атакующий жжёт!',
  'Классический троллинг высшего класса', 'Это надо в учебники!',
  'Аргумент мощный', 'Слил 💀',
];

async function main() {
  console.log('🌱 Seeding database with rich data...');

  // --- Categories ---
  const categories = [
    { name: 'Наука',           slug: 'science' },
    { name: 'Политика',        slug: 'politics' },
    { name: 'Религия',         slug: 'religion' },
    { name: 'Бытовое',         slug: 'household' },
    { name: 'Игры и Кино',     slug: 'games-movies' },
    { name: 'IT-срачи',        slug: 'it' },
    { name: 'Философия',       slug: 'philosophy' },
    { name: 'Спорт',           slug: 'sports' },
    { name: 'Музыка',          slug: 'music' },
    { name: 'Еда и напитки',   slug: 'food' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name },
      create: cat,
    });
  }
  console.log(`  ✔ ${categories.length} categories`);

  const allCategories = await prisma.category.findMany();

  // --- Users ---
  const usersData = [
    { username: 'admin',           email: 'admin@trolliseum.gg',       role: 'ADMIN',     elo: 1500 },
    { username: 'moderator',       email: 'mod@trolliseum.gg',         role: 'MODERATOR', elo: 1300 },
    { username: 'gladiator1',      email: 'gladiator1@trolliseum.gg',  role: 'USER',      elo: 1250 },
    { username: 'gladiator2',      email: 'gladiator2@trolliseum.gg',  role: 'USER',      elo: 1180 },
    { username: 'spectator1',      email: 'spectator1@trolliseum.gg',  role: 'USER',      elo: 1000 },
    { username: 'ТроллМастер',     email: 'troll@trolliseum.gg',       role: 'USER',      elo: 1420 },
    { username: 'ЛогикГуру',       email: 'logic@trolliseum.gg',       role: 'USER',      elo: 1380 },
    { username: 'СпорщикПро',      email: 'spor@trolliseum.gg',        role: 'USER',      elo: 1340 },
    { username: 'ФилософКот',      email: 'cat@trolliseum.gg',         role: 'USER',      elo: 1290 },
    { username: 'ДебатерЗвезда',   email: 'star@trolliseum.gg',        role: 'USER',      elo: 1500 },
    { username: 'КритикВсего',     email: 'critic@trolliseum.gg',      role: 'USER',      elo: 1150 },
    { username: 'АргументБог',     email: 'argbog@trolliseum.gg',      role: 'USER',      elo: 1480 },
    { username: 'НубДебатов',      email: 'noob@trolliseum.gg',        role: 'USER',      elo: 950 },
    { username: 'СоусМэн',         email: 'sauce@trolliseum.gg',       role: 'USER',      elo: 1100 },
    { username: 'ШтормМозг',       email: 'brain@trolliseum.gg',       role: 'USER',      elo: 1350 },
    { username: 'ТихийГений',      email: 'quiet@trolliseum.gg',       role: 'USER',      elo: 1200 },
    { username: 'ЯВсегдаПрав',     email: 'right@trolliseum.gg',       role: 'USER',      elo: 1050 },
    { username: 'КиберВоин',       email: 'cyber@trolliseum.gg',       role: 'USER',      elo: 1310 },
  ];

  const userIds: string[] = [];
  for (const u of usersData) {
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { role: u.role },
      create: {
        username: u.username,
        email: u.email,
        passwordHash,
        role: u.role,
        eloRating: u.elo,
      },
    });
    userIds.push(user.id);
  }
  console.log(`  ✔ ${usersData.length} users (incl. admin + moderator)`);

  // Helper: pick random element
  const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const pickIdx = (max: number) => Math.floor(Math.random() * max);

  // --- Finished matches with messages and votes ---
  const modes = ['BLITZ', 'RAPID', 'CLASSIC'];
  const modePresets: Record<string, { msg: number; time: number }> = {
    BLITZ:   { msg: 5, time: 60 },
    RAPID:   { msg: 3, time: 180 },
    CLASSIC: { msg: 3, time: 600 },
  };

  // skip admin (0) and moderator (1) for matches, use indices 2+
  const playerIds = userIds.slice(2);

  const demoMatches = await prisma.match.findMany({ where: { seedKey: { startsWith: 'seed-finished-' } }, select: { id: true } });
  if (demoMatches.length > 0) {
    // Replace only our own generated archive data, leaving player-created matches intact.
    const ids = demoMatches.map(({ id }) => id);
    await prisma.$transaction([
      prisma.debateMessage.deleteMany({ where: { matchId: { in: ids } } }),
      prisma.spectatorChatMessage.deleteMany({ where: { matchId: { in: ids } } }),
      prisma.vote.deleteMany({ where: { matchId: { in: ids } } }),
      prisma.archiveComment.deleteMany({ where: { matchId: { in: ids } } }),
      prisma.match.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }

  const categoryBySlug = new Map(allCategories.map((category) => [category.slug, category]));
  for (let i = 0; i < DEBATES.length; i++) {
    const debate = DEBATES[i];
    const defenderId = playerIds[i % playerIds.length];
    const attackerId = playerIds[(i + 1) % playerIds.length];
    const defenderWins = debate.winner === 'defender';
    const winnerId = defenderWins ? defenderId : attackerId;
    const mode = modes[i % modes.length];
    const preset = modePresets[mode];
    const createdAt = new Date(Date.now() - (i + 1) * 86400000);
    const startedAt = new Date(createdAt.getTime() + 5 * 60000);
    const finishedAt = new Date(startedAt.getTime() + 15 * 60000);

    const match = await prisma.match.create({
      data: {
        seedKey: `seed-finished-${i}`,
        categoryId: categoryBySlug.get(debate.category)!.id,
        thesis: debate.thesis,
        status: 'FINISHED',
        mode,
        maxMessagesPerPlayer: 3,
        timePerTurnSeconds: preset.time,
        defenderId,
        attackerId,
        currentTurnUserId: null,
        winnerId,
        winReason: 'VOTES',
        defenderMessagesCount: debate.defender.length,
        attackerMessagesCount: debate.attacker.length,
        createdAt,
        startedAt,
        finishedAt,
      },
    });

    const totalTurns = debate.defender.length + debate.attacker.length;
    for (let t = 1; t <= totalTurns; t++) {
      const isDefender = t % 2 === 1;
      await prisma.debateMessage.create({
        data: {
          matchId: match.id,
          authorId: isDefender ? defenderId : attackerId,
          content: isDefender ? debate.defender[(t - 1) / 2] : debate.attacker[(t - 2) / 2],
          turnNumber: t,
          createdAt: new Date(startedAt.getTime() + t * 90000),
        },
      });
    }

    // Votes are consistent with the seeded winner; participants cannot vote.
    const eligibleVoters = playerIds.filter((id) => id !== defenderId && id !== attackerId);
    const voterCount = Math.min(eligibleVoters.length, 4 + (i % 4));
    for (let v = 0; v < voterCount; v++) {
      const voterId = eligibleVoters[(v + i) % eligibleVoters.length];
      await prisma.vote.create({
        data: {
          matchId: match.id,
          voterId,
          votedForId: v < Math.ceil(voterCount * (0.55 + (i % 3) * 0.1)) ? winnerId : (defenderWins ? attackerId : defenderId),
        },
      });
    }

    const spectatorId = playerIds[(i + 2) % playerIds.length];
    await prisma.spectatorChatMessage.create({ data: {
      matchId: match.id,
      authorId: spectatorId,
      content: `В этом споре важнее всего: ${i % 2 === 0 ? 'конкретные последствия для жителей' : 'не смешивать принцип и практический компромисс'}.`,
      createdAt: new Date(startedAt.getTime() + totalTurns * 90000 + 60000),
    } });
    await prisma.archiveComment.create({ data: {
      matchId: match.id,
      authorId: spectatorId,
      content: `Итог: ${defenderWins ? 'защитник' : 'атакующий'} убедил лучше — спор завершился голосованием зрителей.`,
      createdAt: finishedAt,
    } });

    // Update player stats
    await prisma.user.update({
      where: { id: defenderId },
      data: {
        matchesPlayed: { increment: 1 },
        ...(defenderWins ? { wins: { increment: 1 } } : { losses: { increment: 1 } }),
      },
    });
    await prisma.user.update({
      where: { id: attackerId },
      data: {
        matchesPlayed: { increment: 1 },
        ...(defenderWins ? { losses: { increment: 1 } } : { wins: { increment: 1 } }),
      },
    });

  }
  console.log(`  ✔ ${DEBATES.length} coherent finished matches with messages & votes`);

  // --- Live matches ---
  for (let i = 0; i < 3; i++) {
    const defIdx = pickIdx(playerIds.length);
    let atkIdx = pickIdx(playerIds.length);
    while (atkIdx === defIdx) atkIdx = pickIdx(playerIds.length);
    const mode = pick(modes);
    const preset = modePresets[mode];
    const cat = pick(allCategories);

    await prisma.match.upsert({
      where: { seedKey: `seed-live-${i}` },
      update: {
        categoryId: cat.id,
        thesis: pick(DEBATES).thesis,
        mode,
        maxMessagesPerPlayer: preset.msg,
        timePerTurnSeconds: preset.time,
        defenderId: playerIds[defIdx],
        attackerId: playerIds[atkIdx],
        currentTurnUserId: playerIds[defIdx],
        turnExpiresAt: new Date(Date.now() + preset.time * 1000),
        startedAt: new Date(Date.now() - 600000),
      },
      create: {
        seedKey: `seed-live-${i}`,
        categoryId: cat.id,
        thesis: pick(DEBATES).thesis,
        status: 'LIVE',
        mode,
        maxMessagesPerPlayer: preset.msg,
        timePerTurnSeconds: preset.time,
        defenderId: playerIds[defIdx],
        attackerId: playerIds[atkIdx],
        currentTurnUserId: playerIds[defIdx],
        turnExpiresAt: new Date(Date.now() + preset.time * 1000),
        startedAt: new Date(Date.now() - 600000),
      },
    });
  }
  console.log('  ✔ 3 live matches');

  // --- Waiting matches ---
  for (let i = 0; i < 5; i++) {
    const defIdx = pickIdx(playerIds.length);
    const mode = pick(modes);
    const preset = modePresets[mode];
    const cat = pick(allCategories);

    await prisma.match.upsert({
      where: { seedKey: `seed-waiting-${i}` },
      update: {
        categoryId: cat.id,
        thesis: DEBATES[(i + 3) % DEBATES.length].thesis,
        mode,
        maxMessagesPerPlayer: preset.msg,
        timePerTurnSeconds: preset.time,
        defenderId: playerIds[defIdx],
      },
      create: {
        seedKey: `seed-waiting-${i}`,
        categoryId: cat.id,
        thesis: DEBATES[(i + 3) % DEBATES.length].thesis,
        status: 'WAITING',
        mode,
        maxMessagesPerPlayer: preset.msg,
        timePerTurnSeconds: preset.time,
        defenderId: playerIds[defIdx],
      },
    });
  }
  console.log('  ✔ 5 waiting matches');

  // --- Archive comments on finished matches ---
  // --- Sample reports ---
  const reports = [
    { type: 'BUG',    subject: 'Таймер не работает',              description: 'При блиц-режиме таймер замирает на 30 секундах и не обнуляется' },
    { type: 'BUG',    subject: 'Не загружается страница профиля', description: 'При переходе на профиль другого игрока — белый экран' },
    { type: 'PLAYER', subject: 'Оскорбления в чате',              description: 'Игрок постоянно оскорбляет в зрительском чате, мат через слово' },
    { type: 'PLAYER', subject: 'Намеренный слив матчей',          description: 'Игрок специально проигрывает друзьям для накрутки рейтинга' },
    { type: 'OTHER',  subject: 'Добавьте категорию "Аниме"',      description: 'Хочется обсуждать аниме и мангу в отдельной категории!' },
    { type: 'BUG',    subject: 'Дублирование сообщений',          description: 'Иногда одно сообщение отправляется дважды в дебатах' },
    { type: 'PLAYER', subject: 'Использование ботов',             description: 'Подозрение что игрок использует ChatGPT для генерации аргументов' },
  ];
  for (let i = 0; i < reports.length; i++) {
    const r = reports[i];
    await prisma.report.upsert({
      where: { seedKey: `seed-report-${i}` },
      update: {
        type: r.type,
        subject: r.subject,
        description: r.description,
        status: i < 2 ? 'RESOLVED' : i < 4 ? 'IN_PROGRESS' : 'OPEN',
        adminResponse: i < 2 ? 'Исправлено в обновлении v1.2' : i < 4 ? 'Разбираемся' : null,
      },
      create: {
        seedKey: `seed-report-${i}`,
        type: r.type,
        subject: r.subject,
        description: r.description,
        authorId: pick(playerIds),
        targetUserId: r.type === 'PLAYER' ? pick(playerIds) : null,
        status: i < 2 ? 'RESOLVED' : i < 4 ? 'IN_PROGRESS' : 'OPEN',
        adminResponse: i < 2 ? 'Исправлено в обновлении v1.2' : i < 4 ? 'Разбираемся' : null,
      },
    });
  }
  console.log('  ✔ 7 sample reports');

  // --- Sample warnings ---
  await prisma.warning.upsert({
      where: { seedKey: 'seed-warning-0' },
      update: {},
      create: { seedKey: 'seed-warning-0', userId: playerIds[pickIdx(playerIds.length)], reason: 'Оскорбления в чате', issuedBy: 'admin' },
  });
  await prisma.warning.upsert({
      where: { seedKey: 'seed-warning-1' },
      update: {},
      create: { seedKey: 'seed-warning-1', userId: playerIds[pickIdx(playerIds.length)], reason: 'Спам в зрительском чате', issuedBy: 'moderator' },
  });
  console.log('  ✔ 2 sample warnings');
  console.log('✅ Rich seed completed!');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error('❌ Seed failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
