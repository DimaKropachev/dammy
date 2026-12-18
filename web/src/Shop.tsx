import { useEffect, useState } from "react";
import {
  ArrowRight,
  FileText,
  UploadCloud,
  X,
  Trash2,
  Pencil,
  ShoppingBag,
  Zap,
  Minus,
  Plus,
} from "lucide-react";
import {
  api,
  money,
  picture,
  total,
  selection,
  type Product,
  type CartItem,
  type Quote,
  type Selection,
  type User,
  type Order,
  type Settings,
} from "./model";

function Files({
  files,
  set,
}: {
  files: File[];
  set: (files: File[]) => void;
}) {
  const [error, warn] = useState("");
  function add(next: File[]) {
    warn("");
    if (next.length + files.length > 5)
      return warn("Максимум 5 файлов на позицию");
    if (
      next.some(
        (f) =>
          !f.size ||
          f.size > 10 * 1024 * 1024 ||
          !/[.](png|jpe?g|pdf)$/i.test(f.name),
      )
    )
      return warn("Проверьте размер и формат макета");
    set([...files, ...next]);
  }
  return (
    <div className="files stack">
      <label
        className="upload"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add([...e.dataTransfer.files]);
        }}
      >
        <UploadCloud />
        <b>Загрузить макет</b>
        <small>PDF, PNG, JPG · до 5 файлов по 10 МБ</small>
        <input
          type="file"
          multiple
          accept=".png,.pdf,.jpg,.jpeg"
          onChange={(e) => {
            add([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </label>
      {files.map((f, i) => (
        <div className="row" key={i}>
          <FileText />
          <span className="grow">{f.name}</span>
          <button
            aria-label="Убрать файл"
            type="button"
            onClick={() => {
              set(files.filter((_, k) => k !== i));
              warn("");
            }}
          >
            <X />
          </button>
        </div>
      ))}
      {!!error && <div role="alert">{error}</div>}
    </div>
  );
}
export function Configure({
  product: p,
  existing,
  save,
}: {
  product: Product;
  existing?: CartItem;
  save: (item: CartItem) => void;
}) {
  const [item, change] = useState<Selection>(
    existing?.quote.version === p.version
      ? selection(existing.quote)
      : {
          version: p.version,
          productId: p.id,
          quantity: p.minimum,
          choices: p.options.map(() => 0),
          rush: false,
        },
  );
  const [files, attach] = useState<File[]>(existing?.files ?? []),
    [error, warn] = useState(""),
    [quote, price] = useState<Quote>();
  useEffect(() => {
    let alive = true;
    warn("");
    price(undefined);
    const t = setTimeout(
      () =>
        api<Quote>("quote", item)
          .then((v) => {
            if (alive) price(v);
          })
          .catch((e) => {
            if (alive) warn(e.message);
          }),
      130,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [item]);
  const qty = (n: number) => change({ ...item, quantity: n });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (quote) save({ quote, files });
      }}
    >
      <div className="config">
        <div className="stack">
          <img className="preview" src={picture(p.image)} alt={p.name} />
          <p>{p.description}</p>
          <Files files={files} set={attach} />
          {!files.length && <small>Можно добавить позже в корзине</small>}
        </div>
        <div className="stack">
          {existing && existing.quote.version !== p.version && (
            <div role="alert">
              Условия изменились. Выберите параметры заново.
            </div>
          )}
          {p.options.map((g, i) =>
            g.name === "Скругление углов" && g.choices.length === 2 ? (
              <label key={i} className="row check">
                <input
                  type="checkbox"
                  checked={item.choices[i] === 1}
                  onChange={(e) =>
                    change({
                      ...item,
                      choices: item.choices.map((v, k) =>
                        k === i ? +e.target.checked : v,
                      ),
                    })
                  }
                />
                {g.name} · +{money(g.choices[1].extra)}/шт.
              </label>
            ) : (
              <label key={i}>
                {g.name}
                <select
                  value={item.choices[i]}
                  onChange={(e) =>
                    change({
                      ...item,
                      choices: item.choices.map((v, k) =>
                        k === i ? +e.target.value : v,
                      ),
                    })
                  }
                >
                  {g.choices.map((c, j) => (
                    <option value={j} key={j}>
                      {c.name}
                      {c.extra ? " (+" + money(c.extra) + "/шт.)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ),
          )}
          <label>
            Тираж, шт.{" "}
            <span className="runs">
              {[1, 2, 5, 10]
                .map((x) => p.minimum * x)
                .filter((n) => n <= 100000)
                .map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={n === item.quantity}
                    onClick={() => qty(n)}
                  >
                    {n}
                  </button>
                ))}
            </span>
            <div className="step">
              <button
                type="button"
                aria-label="Уменьшить"
                onClick={() =>
                  qty(Math.max(p.minimum, item.quantity - p.minimum))
                }
              >
                <Minus />
              </button>
              <input
                type="number"
                min={p.minimum}
                max={100000}
                required
                value={item.quantity || ""}
                onChange={(e) => qty(+e.target.value)}
              />
              <button
                type="button"
                aria-label="Увеличить"
                onClick={() => qty(Math.min(100000, item.quantity + p.minimum))}
              >
                <Plus />
              </button>
            </div>
          </label>
          <label className="row check">
            <input
              type="checkbox"
              checked={item.rush}
              onChange={() => change({ ...item, rush: !item.rush })}
            />
            <Zap />
            Срочная печать +30%
          </label>
          <small>
            {item.rush ? "1 рабочий день" : "3 рабочих дня"} после проверки
            макета
          </small>
          {error && (
            <div role="alert">
              {error}{" "}
              {error.includes("изменились") && (
                <button
                  type="button"
                  className="link"
                  onClick={() => location.reload()}
                >
                  Обновить каталог
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="spread bottom">
        <h3>{quote ? money(quote.amount) : "—"}</h3>
        <button className="primary" disabled={!quote}>
          {existing ? "Сохранить" : "В корзину"} <ShoppingBag />
        </button>
      </div>
    </form>
  );
}

export function LineInfo({ q }: { q: Quote }) {
  return (
    <div className="line">
      <img src={picture(q.image)} alt="" />
      <div>
        <h3>
          {q.name} · {q.quantity} шт.
        </h3>
        <small>
          {[...q.details, q.rush ? "Срочно" : "Стандартный срок"].join(", ")}
        </small>
      </div>
      <b>{money(q.amount)}</b>
    </div>
  );
}
export function Cart({
  cart,
  edit,
  remove,
  next,
  back,
}: {
  cart: CartItem[];
  edit: (i: number) => void;
  remove: (i: number) => void;
  next: () => void;
  back: () => void;
}) {
  const size = cart.flatMap((c) => c.files).reduce((n, f) => n + f.size, 0);
  const missing = cart.findIndex((c) => !c.files.length);
  return !cart.length ? (
    <div className="empty">
      <ShoppingBag size={40} />
      <h3>В корзине пока пусто</h3>
      <button className="primary" onClick={back}>
        К каталогу <ArrowRight />
      </button>
    </div>
  ) : (
    <div className="stack">
      {cart.map(({ quote, files }, i) => (
        <div className="stack box" key={i}>
          <LineInfo q={quote} />
          {files.map((f, k) => (
            <small key={k}>
              <FileText size={14} /> {f.name}
            </small>
          ))}
          <div className="spread">
            <button className="link" onClick={() => edit(i)}>
              <Pencil />
              {files.length ? "Изменить" : "Добавить макет"}
            </button>
            <button aria-label="Удалить позицию" onClick={() => remove(i)}>
              <Trash2 />
            </button>
          </div>
        </div>
      ))}
      <button className="link" onClick={back}>
        + Добавить ещё товар
      </button>
      {size > 40 * 1024 * 1024 && (
        <div role="alert">Общий лимит 40 МБ. Уберите часть файлов.</div>
      )}
      {missing >= 0 && (
        <small>Для оформления нужен макет для каждой позиции.</small>
      )}
      <div className="spread bottom">
        <h3>{money(total(cart))}</h3>
        <button
          className="primary"
          disabled={size > 40 * 1024 * 1024}
          onClick={() => (missing < 0 ? next() : edit(missing))}
        >
          {missing < 0 ? "Оформить" : "Добавить макет"}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
export function Checkout({
  cart,
  user,
  settings,
  done,
  back,
  lock,
  locked,
  requestKey,
  balance,
}: {
  cart: CartItem[];
  user: User;
  settings: Settings;
  done: (o: Order) => void;
  back: () => void;
  lock: (b: boolean) => void;
  locked: boolean;
  requestKey: string;
  balance: number;
}) {
  const [courier, ship] = useState(false),
    [error, warn] = useState("");
  const [redeem, toggle] = useState(false);
  const limit = Math.min(Math.floor((total(cart) * 30) / 10000), balance);
  const spend = redeem ? limit : 0;
  const subtotal = total(cart) - spend * 100;
  const sum = subtotal + (courier ? settings.courier : 0);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (locked) return;
        const order = {
          ...Object.fromEntries(new FormData(e.currentTarget)),
          delivery: courier ? "courier" : "pickup",
          key: requestKey,
          items: cart.map((c) => selection(c.quote)),
          expected: sum,
          spend,
        };
        const body = new FormData();
        body.set("order", JSON.stringify(order));
        cart.forEach((c, i) =>
          c.files.forEach((f) => body.append("files" + i, f)),
        );
        lock(true);
        warn("");
        try {
          await done(await api("orders", body));
        } catch (err) {
          warn((err as Error).message);
        } finally {
          lock(false);
        }
      }}
    >
      <div className="spread">
        <button className="link" type="button" disabled={locked} onClick={back}>
          ← В корзину
        </button>
        <small>{user.email}</small>
      </div>
      <div className="pair">
        <label>
          Имя
          <input
            name="name"
            defaultValue={user.name}
            maxLength={80}
            required
            autoComplete="name"
          />
        </label>
        <label>
          Телефон
          <input
            type="tel"
            required
            name="phone"
            defaultValue={user.phone ? "+" + user.phone : ""}
            placeholder="+7 999 000-00-00"
            maxLength={40}
            autoComplete="tel"
          />
        </label>
      </div>
      <label>
        Получение
        <select
          value={courier ? "yes" : "no"}
          onChange={(e) => ship(e.target.value === "yes")}
        >
          <option value="no">Самовывоз · бесплатно</option>
          <option value="yes">Курьер · {money(settings.courier)}</option>
        </select>
      </label>
      {courier ? (
        <label>
          Адрес доставки
          <input name="address" maxLength={300} required />
        </label>
      ) : (
        <small>{settings.pickup}</small>
      )}
      <label>
        Оплата при получении
        <select name="payment">
          <option value="card">Банковской картой</option>
          <option value="cash">Наличными</option>
        </select>
      </label>
      <div className="reward stack">
        {limit > 0 && (
          <label className="row check">
            <input
              type="checkbox"
              checked={redeem}
              onChange={(e) => toggle(e.target.checked)}
            />
            Списать {limit} Б · −{money(limit * 100)}
          </label>
        )}
        <small>
          После выдачи начислим {Math.floor((subtotal * 5) / 10000)} Б за печать
        </small>
      </div>
      <label>
        Комментарий
        <textarea
          name="comment"
          maxLength={1000}
          placeholder="Пожелания к заказу"
        />
      </label>
      {error && (
        <div role="alert">
          {error}{" "}
          {error.includes("изменились") && (
            <button
              type="button"
              className="link"
              onClick={() => location.reload()}
            >
              Обновить каталог
            </button>
          )}
        </div>
      )}
      <div className="spread bottom">
        <h3>{money(sum)}</h3>
        <button disabled={locked} className="primary">
          {locked ? "Отправляем…" : "Подтвердить заказ"}
        </button>
      </div>
    </form>
  );
}
