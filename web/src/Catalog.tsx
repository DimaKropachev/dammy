import { useState } from "react";
import {
  ArrowUpRight,
  Heart,
  Search,
  X,
  LayoutGrid,
  ArrowRight,
} from "lucide-react";
import { money, picture, type Product } from "./model";

export function Catalog({
  products,
  pick,
  favorites,
  like,
  only,
  showAll,
  calculate,
}: {
  products: Product[];
  pick: (p: Product) => void;
  favorites: number[];
  like: (id: number) => void;
  only: boolean;
  showAll: () => void;
  calculate: () => void;
}) {
  const [filter, choose] = useState(""),
    [q, search] = useState("");
  const sorted = [...products].sort((a, b) => {
    const index = (p: Product) => (p.image === "booklets" ? 3.5 : p.id);
    return index(a) - index(b);
  });
  const available = sorted.filter((p) => !only || favorites.includes(p.id));
  const categories = [...new Set(available.map((p) => p.category))];
  const visible = available.filter(
    (p) =>
      (!categories.includes(filter) || p.category === filter) &&
      (p.name + " " + p.category + " " + p.description)
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  return (
    <>
      {!only && (
        <section className="hero">
          <img
            className="heroart"
            src="/atelier.jpg"
            alt="Бордовый каталог с золотым тиснением, визитки и образцы бумаги"
          />
          <div className="pitch">
            <div className="eyebrow">Онлайн-типография</div>
            <h1>
              Печать с заботой
              <br />
              <em>о каждой детали</em>
            </h1>
            <p>
              Рассчитайте стоимость, загрузите макет
              <br className="desktop" /> и оформите заказ за пару минут.
            </p>
            <button className="primary" onClick={calculate}>
              Рассчитать заказ <ArrowUpRight />
            </button>
          </div>
        </section>
      )}
      <section id="catalog">
        <div className="spread catalog-title">
          <h2>{only ? "Избранное" : "Каталог продукции"}</h2>
          <div className="search">
            <Search />
            <input
              placeholder="Поиск по каталогу"
              aria-label="Поиск по каталогу"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            {q && (
              <button aria-label="Очистить" onClick={() => search("")}>
                <X />
              </button>
            )}
          </div>
        </div>
        <div className="filters">
          {["", ...categories].map((c) => (
            <button
              key={c}
              className={
                (categories.includes(filter) ? filter : "") === c
                  ? "selected"
                  : ""
              }
              onClick={() => choose(c)}
            >
              {!c && <LayoutGrid />}
              {c || "Все товары"}
            </button>
          ))}
        </div>
        <div className="grid">
          {visible.map((p) => (
            <article key={p.id} className="tile">
              <button className="product" onClick={() => pick(p)}>
                <div className="photo">
                  <img src={picture(p.image)} alt="" />
                </div>
                <div className="spread caption">
                  <div>
                    <h3>{p.name}</h3>
                    <div className="price">
                      от {money(p.price * p.minimum)}{" "}
                      <span>/ {p.minimum} шт.</span>
                    </div>
                  </div>
                  <i>
                    <ArrowUpRight />
                  </i>
                </div>
              </button>
              <button
                aria-pressed={favorites.includes(p.id)}
                className="heart"
                aria-label={"Избранное · " + p.name}
                onClick={() => like(p.id)}
              >
                <Heart />
              </button>
            </article>
          ))}
        </div>
        {!visible.length && (
          <div className="empty">
            <h3>
              {only && !available.length
                ? "В избранном пока пусто"
                : "Товары не найдены"}
            </h3>
            <button
              className="link"
              onClick={() => {
                search("");
                choose("");
                showAll();
              }}
            >
              Показать весь каталог <ArrowRight />
            </button>
          </div>
        )}
      </section>
    </>
  );
}
