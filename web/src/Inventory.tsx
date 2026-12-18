import { useState, useEffect } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { type Product, api, picture, money } from "./model";
import { Modal } from "./Shared";

const images: Record<string, string> = {
  cards: "Визитки",
  booklets: "Буклеты",
  flyers: "Листовки",
  stickers: "Стикеры",
  books: "Каталоги",
  posters: "Плакаты",
  cups: "Кружки",
  bags: "Шоперы",
  shirts: "Футболки",
};
const blank: Product = {
  id: 0,
  name: "",
  description: "",
  category: "Полиграфия",
  price: 100,
  minimum: 1,
  image: "cards",
  active: true,
  options: [],
  version: 0,
};

export function Inventory({ reload }: { reload: () => void }) {
  const [items, set] = useState<Product[]>([]),
    [draft, edit] = useState<Product>(),
    [error, warn] = useState("");
  function load() {
    api<Product[]>("admin/products")
      .then(set)
      .catch((e) => warn(e.message));
  }
  useEffect(load, []);
  return (
    <>
      <button className="primary fit" onClick={() => edit(blank)}>
        <Plus />
        Добавить товар
      </button>
      {error && <div role="alert">{error}</div>}
      {items.map((p) => (
        <button key={p.id} className="box row" onClick={() => edit(p)}>
          <img className="thumb" src={picture(p.image)} alt="" />
          <span className="grow">
            {p.name} · {p.active ? p.category : "Скрыт"}
          </span>
          <b>{money(p.price)}/шт.</b>
          <Pencil />
        </button>
      ))}
      {draft && (
        <Editor
          initial={draft}
          close={() => edit(undefined)}
          saved={() => {
            edit(undefined);
            load();
            reload();
          }}
        />
      )}
    </>
  );
}
function Editor({
  initial,
  close,
  saved,
}: {
  initial: Product;
  close: () => void;
  saved: () => void;
}) {
  const [p, set] = useState(initial),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const change = (fn: (v: Product) => void) => {
    const copy = structuredClone(p);
    fn(copy);
    set(copy);
  };
  return (
    <Modal
      title={p.id ? "Редактирование товара" : "Новый товар"}
      close={close}
      wide
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          try {
            await api("admin/products", p);
            saved();
          } catch (err) {
            warn((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <div className="pair">
          <label>
            Название
            <input
              value={p.name}
              required
              maxLength={80}
              onChange={(e) => set({ ...p, name: e.target.value })}
            />
          </label>
          <label>
            Категория
            <input
              value={p.category}
              required
              maxLength={50}
              onChange={(e) => set({ ...p, category: e.target.value })}
            />
          </label>
        </div>
        <label>
          Описание
          <textarea
            required
            maxLength={500}
            value={p.description}
            onChange={(e) => set({ ...p, description: e.target.value })}
          />
        </label>
        <div className="pair">
          <label>
            Цена за штуку, ₽
            <input
              type="number"
              step=".01"
              min=".01"
              max="100000"
              required
              defaultValue={p.price / 100}
              onChange={(e) =>
                set({ ...p, price: Math.round(+e.target.value * 100) })
              }
            />
          </label>
          <label>
            Минимальный тираж
            <input
              type="number"
              min="1"
              max="100000"
              required
              value={p.minimum || ""}
              onChange={(e) => set({ ...p, minimum: +e.target.value })}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            Изображение
            <select
              value={p.image}
              onChange={(e) => set({ ...p, image: e.target.value })}
            >
              {Object.entries(images).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="row check">
            <input
              type="checkbox"
              checked={p.active}
              onChange={() => set({ ...p, active: !p.active })}
            />
            Показывать в каталоге
          </label>
        </div>
        <h3>Параметры и доплата за штуку, ₽</h3>
        {p.options.map((g, i) => (
          <div className="box stack" key={i}>
            <div className="row">
              <input
                aria-label="Параметр"
                required
                placeholder="Например, бумага"
                value={g.name}
                onChange={(e) =>
                  change((v) => (v.options[i].name = e.target.value))
                }
              />
              <button
                type="button"
                className="danger"
                onClick={() => change((v) => v.options.splice(i, 1))}
              >
                Удалить
              </button>
            </div>
            {g.choices.map((c, k) => (
              <div className="row variant" key={k}>
                <input
                  aria-label="Вариант"
                  required
                  placeholder="Вариант"
                  value={c.name}
                  onChange={(e) =>
                    change(
                      (v) => (v.options[i].choices[k].name = e.target.value),
                    )
                  }
                />
                <input
                  aria-label="Доплата"
                  disabled={!k}
                  required
                  type="number"
                  step=".01"
                  min="0"
                  max="100000"
                  value={c.extra / 100}
                  onChange={(e) =>
                    change(
                      (v) =>
                        (v.options[i].choices[k].extra = Math.round(
                          +e.target.value * 100,
                        )),
                    )
                  }
                />
                {k > 0 && (
                  <button
                    type="button"
                    aria-label="Убрать вариант"
                    onClick={() =>
                      change((v) => v.options[i].choices.splice(k, 1))
                    }
                  >
                    <X />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="link"
              onClick={() =>
                change((v) => v.options[i].choices.push({ name: "", extra: 0 }))
              }
            >
              + Вариант
            </button>
          </div>
        ))}
        <button
          type="button"
          className="link"
          onClick={() =>
            change((v) =>
              v.options.push({ name: "", choices: [{ name: "", extra: 0 }] }),
            )
          }
        >
          + Добавить параметр
        </button>
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy}>
          Сохранить товар
        </button>
      </form>
    </Modal>
  );
}
