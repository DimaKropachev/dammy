import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Download, RefreshCw } from "lucide-react";
import { api, money, type Order, type User } from "./model";
import { LineInfo } from "./Shop";
import { Inventory } from "./Inventory";

import { statuses, date, Clients, Repeat } from "./Account";
import type { CartItem } from "./model";
const next: Record<string, string> = {
  new: "accepted",
  accepted: "printing",
  printing: "ready",
  ready: "completed",
};
const status = (o: Order) => o.history.at(-1)!.status;
export function Orders({
  initial,
  add,
  admin,
  user,
  logout,
  reload,
  go,
  notify,
}: {
  admin: boolean;
  initial?: number;
  add: (next: CartItem[]) => Promise<void>;
  user: User;
  logout: () => void;
  reload: () => void;
  go: () => void;
  notify: (msg: string) => void;
}) {
  const [orders, update] = useState<Order[]>(),
    [error, warn] = useState(""),
    [page, show] = useState("Заказы"),
    [q, search] = useState(""),
    [filter, select] = useState(""),
    [busy, wait] = useState(false);
  const path = admin ? "admin/orders" : "orders";
  async function load() {
    try {
      const data = await api<Order[]>(path);
      update(data);
      warn("");
    } catch (e) {
      warn((e as Error).message);
    }
  }
  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, 15000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!orders || admin) return;
    const key = "history" + user.id;
    const known = JSON.parse(localStorage.getItem(key) ?? "{}");
    const changed = orders.find(
      (o) => known[o.id] && known[o.id] !== status(o),
    );
    if (changed)
      notify("Заказ №" + changed.id + " · " + statuses[status(changed)]);
    localStorage.setItem(
      key,
      JSON.stringify(Object.fromEntries(orders.map((o) => [o.id, status(o)]))),
    );
  }, [orders]);
  async function change(o: Order, to: string) {
    if (to === "cancelled" && !confirm("Отменить заказ №" + o.id + "?")) return;
    wait(true);
    try {
      await api(path + "/" + o.id, { from: status(o), to }, "PATCH");
      await load();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const list = orders ?? [];
  const clients = [...new Set(list.map((o) => o.email))];
  const visible = list.filter(
    (o) =>
      (!filter || filter === status(o)) &&
      [o.id, o.name, o.email, o.phone]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <section className="account stack">
      <div className="spread">
        <h2>{admin ? "Управление типографией" : "Мои заказы"}</h2>
        <button className="secondary" onClick={logout}>
          Выйти
        </button>
      </div>
      <p>
        {user.name} · {user.email}
      </p>
      {admin && (
        <div className="filters">
          {(user.role === "admin"
            ? ["Заказы", "Товары", "Клиенты", "Статистика"]
            : ["Заказы", "Клиенты"]
          ).map((x) => (
            <button
              key={x}
              className={page === x ? "selected" : ""}
              onClick={() => {
                show(x);
                search("");
                select("");
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      {page === "Товары" ? (
        <Inventory reload={reload} />
      ) : page === "Статистика" ? (
        <div className="stats">
          <div>
            Всего заказов<h2>{list.length}</h2>
          </div>
          <div>
            Клиентов с заказами<h2>{clients.length}</h2>
          </div>
          <div>
            Сумма выданных заказов
            <h2>
              {money(
                list
                  .filter((o) => status(o) === "completed")
                  .reduce((n, o) => n + o.total, 0),
              )}
            </h2>
          </div>
          {Object.keys(statuses).map((k) => (
            <div key={k}>
              {statuses[k]}
              <h2>{list.filter((o) => status(o) === k).length}</h2>
            </div>
          ))}
        </div>
      ) : page === "Клиенты" ? (
        <Clients
          list={list}
          select={(email) => {
            search(email);
            show("Заказы");
          }}
        />
      ) : (
        <>
          <div className="row tools">
            <input
              placeholder="Номер, имя, почта или телефон"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Статус"
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Все статусы</option>
              {Object.entries(statuses).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
            <button className="icon" aria-label="Обновить" onClick={load}>
              <RefreshCw />
            </button>
          </div>
          {!orders && !error && <p>Загружаем заказы…</p>}
          {orders && !visible.length && (
            <div className="empty">
              <h3>
                {list.length
                  ? "По вашему запросу ничего нет"
                  : "Заказов пока нет"}
              </h3>
              <button className="link" onClick={go}>
                Перейти в каталог <ArrowRight />
              </button>
            </div>
          )}
          {visible.map((o) => (
            <details
              key={o.id}
              className="box"
              open={o.id === initial ? true : undefined}
              ref={(el) => {
                if (el && initial === o.id && !el.dataset.arrived) {
                  el.dataset.arrived = "1";
                  el.scrollIntoView({ block: "start" });
                }
              }}
            >
              <summary>
                <div className="grow">
                  <h3>
                    № {o.id} · {o.lines.map((l) => l.name).join(", ")}
                  </h3>
                  <small>
                    {date(o.history[0].at)} {admin ? "· " + o.name : ""}
                  </small>
                </div>
                <span className={"badge " + status(o)}>
                  {statuses[status(o)]}
                </span>
                <b>{money(o.total)}</b>
                <ChevronDown />
              </summary>
              <div className="stack order">
                {o.lines.map((l, i) => (
                  <div key={i} className="stack">
                    <LineInfo q={l} />
                    {l.files.map((f) => (
                      <a
                        className="link"
                        href={"/api/files/" + f.id}
                        key={f.id}
                        download
                      >
                        <Download />
                        {f.name}
                      </a>
                    ))}
                  </div>
                ))}
                <hr />
                <p>
                  {o.name} · {o.email} · {o.phone}
                </p>
                <p>
                  {o.delivery === "courier"
                    ? "Курьер · " + o.address + " · " + money(o.shipping)
                    : "Самовывоз"}{" "}
                  · {o.payment === "card" ? "Картой" : "Наличными"} при
                  получении
                </p>
                {o.comment && <p>{o.comment}</p>}
                {o.spent > 0 && (
                  <p>
                    Списано бонусов · {o.spent} Б
                    {status(o) === "cancelled" ? " (возвращены)" : ""}
                  </p>
                )}
                {!admin && <Repeat order={o} add={add} />}
                <h3>История статусов</h3>
                {o.history.map((h) => (
                  <div key={h.at} className="spread">
                    <b>{statuses[h.status]}</b>
                    <small>{date(h.at)}</small>
                  </div>
                ))}
                {admin && next[status(o)] && (
                  <div className="spread">
                    <button
                      disabled={busy}
                      className="danger"
                      onClick={() => change(o, "cancelled")}
                    >
                      Отменить заказ
                    </button>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => change(o, next[status(o)])}
                    >
                      Далее · {statuses[next[status(o)]]}
                      <ArrowRight />
                    </button>
                  </div>
                )}
              </div>
            </details>
          ))}
        </>
      )}
    </section>
  );
}
