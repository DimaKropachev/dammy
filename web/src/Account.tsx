import { useEffect, useState } from "react";
import {
  ChevronRight,
  Gift,
  Package,
  Bell,
  Pencil,
  Repeat2,
} from "lucide-react";
import {
  api,
  selection,
  type Order,
  type User,
  type CartItem,
  type Data,
  type Quote,
  money,
} from "./model";

export const statuses: Record<string, string> = {
  new: "Создан",
  accepted: "Принят в работу",
  printing: "Печатается",
  ready: "Готов",
  completed: "Выдан",
  cancelled: "Отменён",
};
export type Profile = {
  balance: number;
  ledger: { orderId: number; reason: string; points: number; at: string }[];
  notices: { orderId: number; status: string; at: string; read: boolean }[];
};
export type Client = {
  name: string;
  phone: string;
  email: string;
  balance: number;
};
export const date = (v: string) =>
  new Date(v).toLocaleString("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function useProfile(id?: number) {
  const [p, set] = useState<Profile>(),
    [error, warn] = useState("");
  async function refresh() {
    if (!id) return;
    try {
      const data = await api<Profile>("profile");
      set(data);
      warn("");
    } catch (e) {
      warn((e as Error).message);
    }
  }
  useEffect(() => {
    set(undefined);
    if (!id) return;
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [id]);
  return { p, error, refresh };
}

export function ProfilePage({
  user,
  p,
  orders,
  logout,
  rename,
}: {
  user: User;
  p?: Profile;
  orders: (id?: number) => void;
  logout: () => void;
  rename: (s: string) => void;
}) {
  const [editing, edit] = useState(false),
    [error, warn] = useState("");
  return (
    <section className="account stack">
      <div className="spread">
        <h2>Профиль</h2>
        <button className="secondary" onClick={logout}>
          Выйти
        </button>
      </div>
      <div className="profile-layout">
        <div className="stack box">
          {editing ? (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const name = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                try {
                  await api("profile", { name }, "PATCH");
                  rename(name);
                  edit(false);
                  warn("");
                } catch (e) {
                  warn((e as Error).message);
                }
              }}
            >
              <label>
                Имя
                <input
                  name="name"
                  defaultValue={user.name}
                  required
                  maxLength={80}
                />
              </label>
              <div className="spread">
                <button type="button" onClick={() => edit(false)}>
                  Отмена
                </button>
                <button className="primary">Сохранить</button>
              </div>
            </form>
          ) : (
            <div className="spread">
              <h3>{user.name}</h3>
              <button
                className="icon"
                aria-label="Изменить имя"
                onClick={() => edit(true)}
              >
                <Pencil />
              </button>
            </div>
          )}
          {error && <div role="alert">{error}</div>}
          <p>{user.email}</p>
          {user.phone && (
            <p>
              +{user.phone}{" "}
              <small>{user.verified ? "Подтверждён" : "Демо"}</small>
            </p>
          )}
          <button className="spread secondary" onClick={() => orders()}>
            <Package />
            Мои заказы
            <ChevronRight />
          </button>
        </div>
        <div className="bonus-card stack">
          <div className="row">
            <Gift />
            Бонусный счёт
          </div>
          <h2>{p?.balance ?? "…"} Б</h2>
          <span>
            1 бонус = 1 ₽. Возвращаем 5% за печать после выдачи. Бонусами можно
            оплатить до 30% печати.
          </span>
        </div>
      </div>
      <h3>История бонусов</h3>
      {p && !p.ledger.length && (
        <p>Здесь появятся начисления и списания по заказам.</p>
      )}
      {p?.ledger.map((e) => (
        <button
          key={e.orderId + e.reason}
          className="box spread"
          onClick={() => orders(e.orderId)}
        >
          <div className="grow">
            {e.reason === "earn"
              ? "Начислено"
              : e.reason === "spend"
                ? "Списано"
                : "Возврат"}{" "}
            · № {e.orderId}
            <br />
            <small>{date(e.at)}</small>
          </div>
          <b>
            {e.points > 0 ? "+" : ""}
            {e.points} Б
          </b>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}

export function Notices({
  p,
  refresh,
  go,
}: {
  p?: Profile;
  refresh: () => void;
  go: (id: number) => void;
}) {
  const [error, warn] = useState("");
  async function read() {
    if (!p?.notices.length) return;
    try {
      await api("seen", { until: p.notices[0].at });
      refresh();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <section className="account stack">
      <div className="spread">
        <h2>Уведомления</h2>
        {p?.notices.some((n) => !n.read) && (
          <button className="link" onClick={read}>
            Прочитать все
          </button>
        )}
      </div>
      {error && <div role="alert">{error}</div>}
      {p && !p.notices.length && (
        <div className="empty">
          <Bell />
          <p>Здесь появятся обновления ваших заказов.</p>
        </div>
      )}
      {p?.notices.map((n) => (
        <button
          className={"row box " + (!n.read ? "unread" : "")}
          key={n.orderId + n.at}
          onClick={() => go(n.orderId)}
        >
          <Package />
          <div className="grow">
            Заказ № {n.orderId} · {statuses[n.status]}
            <br />
            <small>{date(n.at)}</small>
          </div>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}

export function Clients({
  list,
  select,
}: {
  list: Order[];
  select: (email: string) => void;
}) {
  const [clients, set] = useState<Client[]>(),
    [error, warn] = useState(""),
    [q, search] = useState(""),
    [selected, choose] = useState<Client>();
  useEffect(() => {
    api<Client[]>("admin/clients")
      .then(set)
      .catch((e) => warn(e.message));
  }, [list]);
  if (error) return <div role="alert">{error}</div>;
  if (selected) {
    const c = clients?.find((x) => x.email === selected.email) ?? selected;
    const history = list.filter((o) => o.email === c.email);
    return (
      <div className="box stack">
        <button className="link fit" onClick={() => choose(undefined)}>
          ← Все клиенты
        </button>
        <h3>{c.name}</h3>
        <p>
          {c.email} · {c.phone || "Телефон не указан"}
        </p>
        <div className="row">
          <Gift />
          Баланс · {c.balance} Б
        </div>
        <p>
          Выдано на{" "}
          {money(
            history
              .filter((o) => o.history.at(-1)?.status === "completed")
              .reduce((n, o) => n + o.total, 0),
          )}
        </p>
        <button className="secondary" onClick={() => select(c.email)}>
          История заказов ({history.length}) <ChevronRight />
        </button>
      </div>
    );
  }
  return (
    <>
      <input
        placeholder="Найти клиента"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {clients
        ?.filter((c) =>
          [c.email, c.name, c.phone]
            .join(" ")
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
        )
        .map((c) => (
          <button key={c.email} className="box row" onClick={() => choose(c)}>
            <span className="grow">
              {c.name}
              <br />
              <small>{c.email}</small>
            </span>
            <b>{c.balance} Б</b>
            <ChevronRight />
          </button>
        ))}
      {clients && !clients.length && <p>Пока нет клиентов</p>}
    </>
  );
}

export function Repeat({
  order,
  add,
}: {
  order: Order;
  add: (next: CartItem[]) => Promise<void>;
}) {
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function copy() {
    wait(true);
    warn("");
    try {
      const { products } = await api<Data>("start");
      const next: CartItem[] = [];
      for (const l of order.lines) {
        const p = products.find((x) => x.id === l.productId);
        if (!p) throw Error(l.name + " больше нет в каталоге");
        const choices = p.options.map((group) =>
          group.choices.findIndex((c) =>
            l.details.includes(group.name + " • " + c.name),
          ),
        );
        if (
          choices.includes(-1) ||
          choices.length !== l.details.length ||
          l.quantity < p.minimum
        )
          throw Error(
            "Параметры изменились. Настройте товар заново в каталоге.",
          );
        const quote = await api<Quote>("quote", {
          ...selection(l),
          version: p.version,
          choices,
        });
        const files: File[] = [];
        for (const f of l.files) {
          const response = await fetch("/api/files/" + f.id);
          if (!response.ok) throw Error("Не удалось получить макет " + f.name);
          files.push(new File([await response.blob()], f.name));
        }
        next.push({ quote, files });
      }
      await add(next);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button className="primary" disabled={busy} onClick={copy}>
        <Repeat2 />
        {busy ? "Загружаем макеты…" : "Повторить заказ"}
      </button>
      <small>Позиции и макеты добавятся в корзину по текущим ценам.</small>
      {error && <div role="alert">{error}</div>}
    </>
  );
}
