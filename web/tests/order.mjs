import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const url = process.env.APP_URL;
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
const errors = [];
async function visit(width = 1280) {
  const p = await b.newPage({ viewport: { width, height: 820 } });
  p.setDefaultTimeout(5200);
  p.on("pageerror", (err) => errors.push(err.message));
  // Ignore the host antivirus extension's blocked injection. Keep the application CSP strict.
  p.on("console", (m) => {
    if (
      m.type() === "error" &&
      !m.text().includes("gc.kis.v2.scr.kaspersky-labs.com/")
    )
      errors.push(m.text().slice(0, 200));
  });
  await p.goto(url);
  await expect(p.locator(".tile")).toHaveCount(9);
  return p;
}
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const field = (p, name) => p.locator("dialog input[name=" + name + "]");
try {
  const p = await visit(390);
  assert.ok(
    await p
      .locator(".filters button")
      .evaluateAll((arr) =>
        arr.every((x) => x.scrollWidth <= x.clientWidth + 1),
      ),
  );
  await btn(p, "Наклейки").click();
  await expect(p.locator(".tile")).toHaveCount(1);
  await btn(p, "Все товары").click();
  await btn(p, "Рассчитать заказ").click();
  await p.locator(".pick").first().click();
  const file = await readFile("public/cards.jpg");
  await p.locator("input[type=file]").setInputFiles([
    { name: "лицо.jpg", mimeType: "image/jpeg", buffer: file },
    { name: "back.jpg", mimeType: "image/jpeg", buffer: file },
  ]);
  await p.getByRole("checkbox", { name: /Скругление/ }).check();
  await expect(p.locator(".bottom h3")).toHaveText("710 ₽");
  await p.getByRole("checkbox", { name: /Скругление/ }).uncheck();
  await p.getByRole("checkbox", { name: /Срочная/ }).check();
  await expect(p.locator(".bottom h3")).toHaveText("767 ₽");
  await btn(p, "В корзину").click();
  await btn(p, "Изменить").click();
  await btn(p, "Увеличить").click();
  await expect(p.locator(".bottom h3")).toHaveText("1 534 ₽");
  await btn(p, "Сохранить").click();
  await btn(p, "+ Добавить ещё товар").click();
  await p.locator(".product").filter({ hasText: "Кружки" }).click();
  await p.locator("input[type=file]").setInputFiles({
    name: "кружка.jpg",
    mimeType: "image/jpeg",
    buffer: file,
  });
  await btn(p, "В корзину").click();
  await btn(p, "Оформить").waitFor();
  await expect(p.locator("dialog .line")).toHaveCount(2);
  await p.reload();
  await btn(p, "Корзина, 2").click();
  await btn(p, "Оформить").click();
  await btn(p, "Создать аккаунт").click();
  await field(p, "name").fill("Клиент");
  await field(p, "email").fill("test@example.org");
  await field(p, "phone").fill("+7 999 123 45 67");
  await btn(p, "Получить код").click();
  await field(p, "code").fill(await p.getByTestId("demo").innerText());
  await field(p, "password").fill("some password");
  await btn(p, "Зарегистрироваться").click();
  await field(p, "phone").fill("+7 999 123 45 67");
  await p.locator("dialog select").first().selectOption("yes");
  await field(p, "address").fill("Улица, 1");
  await btn(p, "Подтвердить заказ").click();
  await expect(p.locator("dialog h2")).toContainText("Заказ №1001 оформлен");
  await btn(p.locator("dialog"), "Мои заказы").click();
  const orders = await (await p.request.get(url + "/api/orders")).json();
  assert.equal(orders[0].total, 243400);
  assert.equal(orders[0].lines.length, 2);
  assert.equal(orders[0].lines[0].files.length, 2);
  const path = "/api/files/" + orders[0].lines[0].files[0].id;
  assert.equal((await p.request.get(url + "/api/admin/orders")).status(), 403);
  assert.equal(
    (await p.request.post(url + "/api/admin/products", { data: {} })).status(),
    403,
  );
  const other = await visit();
  assert.equal((await other.request.get(url + path)).status(), 401);
  const code = (
    await (
      await other.request.post(url + "/api/code", {
        data: { phone: "79990000001" },
      })
    ).json()
  ).demoCode;
  await other.request.post(url + "/api/register", {
    data: {
      email: "other@example.org",
      phone: "79990000001",
      code,
      name: "Other",
      password: "some password",
    },
  });
  assert.equal((await other.request.get(url + path)).status(), 404);
  assert.deepEqual(
    await (await other.request.get(url + "/api/orders")).json(),
    [],
  );
  const admin = await visit();
  await btn(admin, "Войти").click();
  await field(admin, "email").fill("team@example.org");
  await field(admin, "password").fill(process.env.TEST_PASSWORD);
  await btn(admin.locator("dialog"), "Войти").click();
  await admin.locator("summary").click();
  assert.deepEqual(await (await admin.request.get(url + path)).body(), file);
  await btn(admin, "Далее · Принят в работу").click();
  await expect(admin.locator("summary .badge")).toHaveText("Принят в работу");
  await btn(p, "Обновить").click();
  await expect(p.locator("summary .badge")).toHaveText("Принят в работу");
  await btn(admin, "Товары").click();
  await admin.locator(".account .box").first().click();
  await admin.getByLabel("Цена за штуку, ₽").fill("8.75");
  await btn(admin, "Сохранить товар").click();
  await expect(admin.locator("dialog")).toHaveCount(0);
  const data = await (await p.request.get(url + "/api/start")).json();
  assert.equal(data.products[0].price, 875);
  assert.equal(data.products[0].version, 2);
  assert.equal(
    (await (await p.request.get(url + "/api/orders")).json())[0].total,
    243400,
  );
  await btn(admin, "Заказы").click();
  await admin.locator("summary").click();
  for (const state of ["Печатается", "Готов", "Выдан"]) {
    await btn(admin, "Далее · " + state).click();
    await expect(admin.locator("summary .badge")).toHaveText(state);
  }
  await btn(p, "Обновить").click();
  await expect(p.locator("summary .badge")).toHaveText("Выдан");
  assert.equal(
    (
      await admin.request.patch(url + "/api/admin/orders/1001", {
        data: { from: "new", to: "accepted" },
      })
    ).status(),
    400,
  );
  const profile = async () =>
    await (await p.request.get(url + "/api/profile")).json();
  assert.equal((await profile()).balance, 104);
  await btn(p, "Уведомления").click();
  await expect(p.locator(".unread")).toHaveCount(5);
  await btn(p, "Прочитать все").click();
  await expect(p.locator(".unread")).toHaveCount(0);
  await p.locator(".account button").first().click();
  await btn(p, "Повторить заказ").click();
  await expect(p.locator("dialog .line")).toHaveCount(2);
  await btn(p, "Оформить").click();
  await p.getByRole("checkbox", { name: /Списать 104/ }).check();
  await btn(p, "Подтвердить заказ").click();
  await expect(p.locator("dialog h2")).toContainText("оформлен");
  assert.equal((await profile()).balance, 0);
  const second = (await (await p.request.get(url + "/api/orders")).json())[0];
  assert.equal(second.total, 272100);
  assert.equal(second.lines[0].files.length, 2);
  const mgr = await visit();
  const login = await mgr.request.post(url + "/api/login", {
    data: { email: "manager@example.org", password: process.env.TEST_PASSWORD },
  });
  assert.equal(login.status(), 200);
  assert.equal(
    (await mgr.request.get(url + "/api/admin/products")).status(),
    403,
  );
  assert.equal(
    (await mgr.request.get(url + "/api/admin/clients")).status(),
    200,
  );
  assert.equal(
    (
      await mgr.request.patch(url + "/api/admin/orders/" + second.id, {
        data: { from: "new", to: "cancelled" },
      })
    ).status(),
    200,
  );
  assert.equal((await profile()).balance, 104);
  await btn(p.locator("dialog"), "Мои заказы").click();
  await btn(p, "Выйти").click();
  await expect(p.locator(".tile")).toHaveCount(9);
  assert.equal((await p.request.get(url + path)).status(), 401);
  assert.deepEqual(errors, []);
  console.log(
    "Mobile checkout, persisted cart, access control, files, order status and pricing passed",
  );
} finally {
  await b.close();
}
