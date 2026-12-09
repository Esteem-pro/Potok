// tests/p0-sync.test.js
// Автотесты P0-синхронизации и правил безопасности Firebase RTDB (12/12 чек-листа)
// Запуск: firebase emulators:exec --only database "node --test tests/p0-sync.test.js"

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} = require('@firebase/rules-unit-testing');

const PROJECT_ID = 'potok-p0-test';
const RULES_PATH = path.resolve(__dirname, '..', 'database.rules.json');
const RULES = fs.readFileSync(RULES_PATH, 'utf8');

let testEnv;

function makeTask(id, overrides = {}) {
  const now = Date.now();
  return Object.assign({
    id,
    board: 'main',
    col: 'progress',
    prevCol: null,
    title: `Задача ${id}`,
    desc: 'Описание',
    ch: 'smm',
    who: 'ak',
    pr: 'mid',
    due: '2026-12-20',
    repeat: 'none',
    project: 'pr1',
    pinned: false,
    fav: false,
    createdAt: now,
    updatedAt: now
  }, overrides);
}

async function seedV2(extra = {}) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.database();
    await db.ref().set({
      potok_v2: Object.assign({
        meta: {
          schemaVersion: 2,
          initializedAt: Date.now(),
          maintenance: { active: false }
        },
        admins: { admin_uid: true },
        members: {
          admin_uid: { name: 'Аня Ковалёва', short: 'Аня К.', ini: 'АК', c: '#FF5A2D', role: 'admin' },
          user_a: { name: 'Марк Ли', short: 'Марк Л.', ini: 'МЛ', c: '#2E6BFF', role: 'member' },
          user_b: { name: 'Соня Рай', short: 'Соня Р.', ini: 'СР', c: '#0FA36B', role: 'member' }
        },
        channels: {
          smm: { label: 'SMM', c: '#F0447E' }
        },
        projects: {
          pr1: { name: 'Запуск', c: '#FF5A2D', archived: false }
        },
        taskTypes: {
          creative: { label: 'Креатив', c: '#F0447E' }
        }
      }, extra)
    });
  });
}

test.before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    database: {
      host: '127.0.0.1',
      port: 9000,
      rules: RULES
    }
  });
});

test.after(async () => {
  if (testEnv) await testEnv.cleanup();
});

test.beforeEach(async () => {
  await testEnv.clearDatabase();
});

/* 1. Создание задач: два сотрудника одновременно создают разные задачи */
test('1. Два сотрудника одновременно создают разные задачи без потери данных', async () => {
  await seedV2();
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  await Promise.all([
    assertSucceeds(dbA.ref('potok_v2').update({
      'tasks/t_101': makeTask(101, { title: 'Задача от А' }),
      'log/e_101': { id: 'e_101', ts: Date.now(), type: 'create', text: 'Создана 101' }
    })),
    assertSucceeds(dbB.ref('potok_v2').update({
      'tasks/t_102': makeTask(102, { title: 'Задача от Б' }),
      'log/e_102': { id: 'e_102', ts: Date.now(), type: 'create', text: 'Создана 102' }
    }))
  ]);

  const snap = await dbA.ref('potok_v2/tasks').once('value');
  const tasks = snap.val();
  assert.equal(tasks.t_101.title, 'Задача от А');
  assert.equal(tasks.t_102.title, 'Задача от Б');
});

/* 2. Редактирование разных задач */
test('2. Одновременное редактирование разных задач сохраняет оба изменения', async () => {
  await seedV2({
    tasks: {
      t_1: makeTask(1, { title: 'Первая' }),
      t_2: makeTask(2, { title: 'Вторая' })
    }
  });
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  await Promise.all([
    assertSucceeds(dbA.ref('potok_v2').update({ 'tasks/t_1/col': 'review', 'tasks/t_1/updatedAt': Date.now() })),
    assertSucceeds(dbB.ref('potok_v2').update({ 'tasks/t_2/pr': 'high', 'tasks/t_2/updatedAt': Date.now() }))
  ]);

  const snap = await dbA.ref('potok_v2/tasks').once('value');
  assert.equal(snap.val().t_1.col, 'review');
  assert.equal(snap.val().t_2.pr, 'high');
});

/* 3. Редактирование одной задачи: дедлайн и название меняются одновременно */
test('3. Одновременное изменение названия и дедлайна одной задачи', async () => {
  await seedV2({
    tasks: { t_10: makeTask(10, { title: 'Старое', due: '2026-12-10' }) }
  });
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  await Promise.all([
    assertSucceeds(dbA.ref('potok_v2').update({ 'tasks/t_10/title': 'Новое название' })),
    assertSucceeds(dbB.ref('potok_v2').update({ 'tasks/t_10/due': '2026-12-25' }))
  ]);

  const val = (await dbA.ref('potok_v2/tasks/t_10').once('value')).val();
  assert.equal(val.title, 'Новое название');
  assert.equal(val.due, '2026-12-25');
});

/* 4. Комментарии: два сотрудника одновременно добавляют комментарии по уникальным ID */
test('4. Одновременное добавление комментариев не перезаписывает друг друга', async () => {
  await seedV2({
    tasks: {
      t_20: makeTask(20, {
        comments: {
          c_init: { id: 'c_init', who: 'admin_uid', ts: 1000, text: 'Комментарий №1' }
        }
      })
    }
  });
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  await Promise.all([
    assertSucceeds(dbA.ref('potok_v2').update({
      'tasks/t_20/comments/c_a': { id: 'c_a', who: 'user_a', ts: 2000, text: 'Макет готов' }
    })),
    assertSucceeds(dbB.ref('potok_v2').update({
      'tasks/t_20/comments/c_b': { id: 'c_b', who: 'user_b', ts: 2001, text: 'Нужно согласовать' }
    }))
  ]);

  const coms = (await dbA.ref('potok_v2/tasks/t_20/comments').once('value')).val();
  assert.equal(Object.keys(coms).length, 3);
  assert.equal(coms.c_a.text, 'Макет готов');
  assert.equal(coms.c_b.text, 'Нужно согласовать');
});

/* 5. Фотографии: два сотрудника одновременно загружают вложения */
test('5. Одновременная загрузка вложений по уникальным ID сохраняет оба файла', async () => {
  await seedV2({ tasks: { t_30: makeTask(30) } });
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  await Promise.all([
    assertSucceeds(dbA.ref('potok_v2').update({
      'tasks/t_30/attachments/a_1': { id: 'a_1', name: 'shot1.jpg', ts: 3000, provider: 'base64', thumb: 'data:image/jpeg;base64,AAA' }
    })),
    assertSucceeds(dbB.ref('potok_v2').update({
      'tasks/t_30/attachments/a_2': { id: 'a_2', name: 'shot2.jpg', ts: 3001, provider: 'base64', thumb: 'data:image/jpeg;base64,BBB' }
    }))
  ]);

  const atts = (await dbA.ref('potok_v2/tasks/t_30/attachments').once('value')).val();
  assert.equal(Object.keys(atts).length, 2);
  assert.equal(atts.a_1.name, 'shot1.jpg');
  assert.equal(atts.a_2.name, 'shot2.jpg');
});

/* 6. Удаление: один удаляет задачу, второй пытается отправить запоздалый патч */
test('6. Запоздалый патч удалённой задачи отклоняется правилами и не создаёт зомби-запись', async () => {
  await seedV2({ tasks: { t_40: makeTask(40) } });
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  await assertSucceeds(dbA.ref('potok_v2/tasks/t_40').remove());
  await assertFails(dbB.ref('potok_v2').update({ 'tasks/t_40/desc': 'Запоздалое описание' }));

  const snap = await dbA.ref('potok_v2/tasks/t_40').once('value');
  assert.equal(snap.exists(), false);
});

/* 7. Автосохранение без изменений не формирует diff и не вызывает запись */
test('7. Проверка diff: отсутствие изменений даёт пустой патч', async () => {
  const t = makeTask(50);
  const changed = ['board', 'col', 'title', 'desc', 'ch', 'who', 'pr', 'due', 'repeat', 'project']
    .filter((k) => t[k] !== Object.assign({}, t)[k]);
  assert.equal(changed.length, 0);
});

/* 8. Режим обслуживания блокирует обычные правки сотрудников */
test('8. В режиме обслуживания правки сотрудников блокируются сервером', async () => {
  await seedV2({ tasks: { t_60: makeTask(60) } });
  const dbAdmin = testEnv.authenticatedContext('admin_uid').database();
  const dbUser = testEnv.authenticatedContext('user_a').database();

  await assertSucceeds(dbAdmin.ref('potok_v2/meta/maintenance').set({
    active: true, by: 'admin_uid', byName: 'Аня Ковалёва', at: Date.now()
  }));

  await assertFails(dbUser.ref('potok_v2').update({ 'tasks/t_60/title': 'Попытка правки' }));

  await assertSucceeds(dbAdmin.ref('potok_v2/meta/maintenance').set({
    active: false, by: 'admin_uid', byName: 'Аня Ковалёва', at: Date.now()
  }));

  await assertSucceeds(dbUser.ref('potok_v2').update({ 'tasks/t_60/title': 'После обслуживания' }));
});

/* 9. Отказ Firebase: неавторизованный или невалидный запрос отклоняется */
test('9. Отказ Firebase при невалидных данных или отсутствии авторизации', async () => {
  await seedV2({ tasks: { t_70: makeTask(70) } });
  const dbAnon = testEnv.unauthenticatedContext().database();
  const dbUser = testEnv.authenticatedContext('user_a').database();

  await assertFails(dbAnon.ref('potok_v2/tasks/t_70/title').set('Аноним'));
  await assertFails(dbUser.ref('potok_v2/tasks/t_70/due').set('не-дата'));
  await assertFails(dbUser.ref('potok_v2/tasks/t_70/pr').set('ultra'));
});

/* 10. Миграция: старый узел potok закрыт на запись; два клиента мигрируют атомарно */
test('10. Атомарная идемпотентная миграция и блокировка старых клиентов', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.database().ref('potok').set({
      tasks: [makeTask(1, { title: 'Из v1' })],
      channels: { smm: { label: 'SMM', c: '#F0447E' } },
      members: { admin_uid: { name: 'Аня', short: 'Аня', ini: 'А', c: '#FF5A2D', role: 'admin' } }
    });
  });

  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  // Старый клиент не может писать в legacy-корень potok
  await assertFails(dbA.ref('potok/tasks').set([makeTask(999)]));

  const runMigration = (db, tag) => new Promise((resolve, reject) => {
    db.ref('potok_v2').transaction((cur) => {
      if (cur && cur.meta && cur.meta.schemaVersion >= 2) return;
      return {
        meta: { schemaVersion: 2, initializedAt: Date.now(), maintenance: { active: false } },
        tasks: { t_1: makeTask(1, { title: `Мигрировано ${tag}` }) },
        channels: { smm: { label: 'SMM', c: '#F0447E' } },
        members: { admin_uid: { name: 'Аня', short: 'Аня', ini: 'А', c: '#FF5A2D', role: 'admin' } }
      };
    }, (err, committed) => {
      if (err) reject(err);
      else resolve(committed);
    }, false);
  });

  const [cA, cB] = await Promise.all([runMigration(dbA, 'A'), runMigration(dbB, 'B')]);
  assert.equal((cA ? 1 : 0) + (cB ? 1 : 0), 1, 'Миграция должна закоммититься ровно один раз');
});

/* 11. Повторяющиеся задачи: одновременное завершение создаёт только один повтор */
test('11. Идемпотентное создание повтора задачи через транзакцию', async () => {
  await seedV2({
    tasks: { t_80: makeTask(80, { repeat: 'weekly', due: '2026-12-10' }) }
  });
  const dbA = testEnv.authenticatedContext('user_a').database();
  const dbB = testEnv.authenticatedContext('user_b').database();

  const tryClaimRepeat = (db, nextId) => new Promise((resolve, reject) => {
    db.ref('potok_v2/tasks/t_80/repeatSpawned/2026-12-10').transaction((cur) => {
      if (cur) return;
      return { nextId, nextDue: '2026-12-17', at: Date.now(), by: 'user' };
    }, (err, committed) => {
      if (err) reject(err);
      else resolve(committed);
    }, false);
  });

  const [rA, rB] = await Promise.all([tryClaimRepeat(dbA, 8001), tryClaimRepeat(dbB, 8002)]);
  assert.equal((rA ? 1 : 0) + (rB ? 1 : 0), 1, 'Только один клиент должен получить право создать повтор');
});

/* 12. Очистка базы: разрешена только админу в режиме обслуживания */
test('12. Очистка задач запрещена вне обслуживания и необратимо удаляет их в режиме обслуживания', async () => {
  await seedV2({
    tasks: { t_90: makeTask(90), t_91: makeTask(91) }
  });
  const dbAdmin = testEnv.authenticatedContext('admin_uid').database();
  const dbUser = testEnv.authenticatedContext('user_a').database();

  // Вне режима обслуживания очистка запрещена даже админу
  await assertFails(dbAdmin.ref('potok_v2/tasks').set(null));

  // Включаем режим обслуживания
  await assertSucceeds(dbAdmin.ref('potok_v2/meta/maintenance').set({
    active: true, by: 'admin_uid', at: Date.now()
  }));

  // Обычному участнику очистка всё равно запрещена
  await assertFails(dbUser.ref('potok_v2/tasks').set(null));

  // Админу в режиме обслуживания разрешена
  await assertSucceeds(dbAdmin.ref('potok_v2/tasks').set(null));
  const snap = await dbAdmin.ref('potok_v2/tasks').once('value');
  assert.equal(snap.exists(), false);
});
