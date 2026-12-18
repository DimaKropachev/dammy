import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bell,
  ArrowRight,
  Package,
  Home,
  ChevronRight,
  Heart,
  Menu,
  ShoppingBag,
  UserRound,
  CircleCheck,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import "./dammi.css";
import { useProfile, ProfilePage, Notices } from "./Account";
import { Catalog } from "./Catalog";
import { Modal, Info, Auth } from "./Shared";
import { Cart, Checkout, Configure } from "./Shop";
import { Orders } from "./Orders";
import {
  api,
  cartDB,
  picture,
  money,
  type CartItem,
  type User,
  type Product,
  type Order,
  type Data,
} from "./model";

type Page = "profile" | "notices" | "home" | "favorites" | "orders" | "admin";
type Popup =
  | "menu"
  | "delivery"
  | "design"
  | "auth"
  | "choose"
  | "configure"
  | "cart"
  | "checkout"
  | "done"
  | "";
const empty: User = { id: 0, name: "", email: "", role: "" };
const brand = (
  <>
    <img src="/dammi.png" alt="" />
    <span>
      ДАММИ<small>ТИПОГРАФИЯ</small>
    </span>
  </>
);
function App() {
  const [data, set] = useState<Data>(),
    [failed, fail] = useState("");
  const [page, show] = useState<Page>("home"),
    [popup, open] = useState<Popup>("");
  const [chosen, pick] = useState<Product>(),
    [editing, edit] = useState(-1),
    [cart, change] = useState<CartItem[]>([]);
  const [afterLogin, redirect] = useState<"orders" | "checkout">("orders"),
    [ordered, finish] = useState<Order>();
  const [locked, lock] = useState(false),
    [message, notify] = useState("");
  const [favorites, fav] = useState<number[]>(() =>
    JSON.parse(localStorage.getItem("favorites") || "[]"),
  );
  const { p, refresh, error: profileError } = useProfile(data?.user.id);
  const [initial, focusOrder] = useState<number>();
  const [revision, reset] = useState(0);
  const [cartKey, setCartKey] = useState("");
  const reload = () =>
    api<Data>("start")
      .then(set)
      .catch((e) => {
        if (data) notify(e.message);
        else fail(e.message);
      });
  useEffect(() => {
    reload();
    cartDB()
      .then((saved) => {
        change(saved.items);
        setCartKey(saved.key);
      })
      .catch(() => {
        setCartKey(crypto.randomUUID());
        notify("Корзина будет доступна до закрытия страницы");
      });
    const expired = () => {
      set((v) => v && { ...v, user: empty });
      show("home");
      redirect("orders");
      open("auth");
    };
    window.addEventListener("expired", expired);
    return () => window.removeEventListener("expired", expired);
  }, []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 4000);
      return () => clearTimeout(t);
    }
  }, [message]);
  if (!data || !cartKey)
    return (
      <div className="loading">
        <div className="brand">{brand}</div>
        {failed ? (
          <>
            <p>{failed}</p>
            <button className="primary" onClick={() => location.reload()}>
              Повторить
            </button>
          </>
        ) : (
          <p>Загружаем каталог…</p>
        )}
      </div>
    );
  const { products, user, settings } = data;
  const go = (dest: Page = "home", catalog = false, focus?: number) => {
    focusOrder(focus);
    if (user.id && (dest === "profile" || dest === "notices")) refresh();
    open("");
    show(dest);
    reset((v) => v + 1);
    requestAnimationFrame(() =>
      catalog
        ? document
            .getElementById("catalog")
            ?.scrollIntoView({ behavior: "smooth" })
        : window.scrollTo(0, 0),
    );
  };
  const login = (dest: "checkout" | "orders") => {
    if (user.id) {
      if (dest === "checkout") open(dest);
      else go(dest);
    } else {
      redirect(dest);
      open("auth");
    }
  };
  async function saveCart(next: CartItem[]) {
    const key = crypto.randomUUID();
    lock(true);
    await cartDB({ items: next, key }).catch(() =>
      notify("Не удалось сохранить корзину в этом браузере"),
    );
    setCartKey(key);
    change(next);
    lock(false);
  }
  const configure = (p: Product, i = -1) => {
    pick(p);
    edit(i);
    open("configure");
  };
  const close = () => {
    if (!locked) open(popup === "configure" && editing >= 0 ? "cart" : "");
  };
  const logout = async () => {
    try {
      await api("logout", {});
      set({ ...data, user: empty });
      await saveCart([]);
      go();
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const isStaff = ["admin", "manager"].includes(user.role);
  const myOrders = (id?: number) => go("orders", false, id);
  const nav = (
    <>
      <button onClick={() => go("home", true)}>
        <LayoutGrid />
        Каталог
      </button>
      <button onClick={() => login("orders")}>Мои заказы</button>
      <button onClick={() => open("delivery")}>Доставка и оплата</button>
      <button onClick={() => open("design")}>Требования к макету</button>
    </>
  );
  const account = () =>
    isStaff ? go("admin") : user.id ? go("profile") : login("orders");
  const accountLabel = user.id ? (isStaff ? "Управление" : "Профиль") : "Войти";
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => go()}>
            {brand}
          </button>
          <nav>{nav}</nav>
          <div className="actions">
            {!!user.id && (
              <button
                className="favorite"
                aria-label="Уведомления"
                onClick={() => go("notices")}
              >
                <Bell />
                {p?.notices.some((n) => !n.read) && <i />}
              </button>
            )}
            <button
              aria-label="Избранное"
              className={"favorite " + (page === "favorites" ? "active" : "")}
              onClick={() => go(page === "favorites" ? "home" : "favorites")}
            >
              <Heart />
              {!!favorites.length && <i />}
            </button>
            <button onClick={account} aria-label={accountLabel}>
              {isStaff ? <ShieldCheck /> : <UserRound />}
              <span>{accountLabel}</span>
            </button>
            <button
              className="basket"
              aria-label={"Корзина, " + cart.length}
              onClick={() => open("cart")}
            >
              <ShoppingBag />
              <span>Корзина</span>
              {cart.length > 0 && <b>{cart.length}</b>}
            </button>
            <button
              className="mobile"
              aria-label="Меню"
              onClick={() => open("menu")}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {profileError && (page === "notices" || page === "profile") && (
          <div role="alert">{profileError}</div>
        )}
        {page === "profile" ? (
          <ProfilePage
            p={p}
            user={user}
            logout={logout}
            orders={myOrders}
            rename={(name) => set({ ...data, user: { ...user, name } })}
          />
        ) : page === "notices" ? (
          <Notices p={p} refresh={refresh} go={myOrders} />
        ) : page === "orders" || page === "admin" ? (
          <Orders
            key={page + revision}
            initial={initial}
            add={async (next) => {
              if (cart.length + next.length > 20)
                throw Error("В корзине не хватает места. Максимум 20 позиций.");
              await saveCart([...cart, ...next]);
              open("cart");
            }}
            admin={page === "admin"}
            user={user}
            reload={reload}
            notify={notify}
            go={() => go("home", true)}
            logout={logout}
          />
        ) : (
          <Catalog
            key={revision}
            products={products}
            pick={configure}
            calculate={() => open("choose")}
            only={page === "favorites"}
            showAll={() => go("home", true)}
            favorites={favorites}
            like={(id) => {
              const ids = favorites.includes(id)
                ? favorites.filter((n) => n !== id)
                : [...favorites, id];
              fav(ids);
              localStorage.setItem("favorites", JSON.stringify(ids));
            }}
          />
        )}
      </main>
      <div className="dock">
        <button onClick={() => go()}>
          <Home />
          Главная
        </button>
        <button onClick={() => go("home", true)}>
          <LayoutGrid />
          Каталог
        </button>
        <button onClick={() => login("orders")}>
          <Package />
          Заказы
        </button>
        <button onClick={account}>
          <UserRound />
          {accountLabel}
        </button>
      </div>
      <footer>
        <div className="wrap spread">
          <button className="brand" onClick={() => go()}>
            {brand}
          </button>
          <button onClick={() => login("orders")}>Мои заказы</button>
          <button onClick={() => open("delivery")}>Доставка и оплата</button>
          <button onClick={() => open("design")}>Требования к макету</button>
        </div>
      </footer>
      {popup === "menu" && (
        <Modal title="Меню" close={close}>
          <div className="stack mobilemenu">
            {nav}
            <button onClick={account}>{accountLabel}</button>
          </div>
        </Modal>
      )}
      {(popup === "design" || popup === "delivery") && (
        <Modal
          title={
            popup === "design" ? "Требования к макету" : "Доставка и оплата"
          }
          close={close}
        >
          <Info settings={settings} delivery={popup === "delivery"} />
        </Modal>
      )}
      {popup === "auth" && (
        <Modal
          title={
            afterLogin === "checkout" ? "Вход для оформления" : "Личный кабинет"
          }
          close={close}
        >
          <Auth
            sms={settings.sms}
            done={(u) => {
              set({ ...data, user: u });
              if (afterLogin === "checkout") open("checkout");
              else go(u.role === "client" ? "home" : "admin");
            }}
          />
        </Modal>
      )}
      {popup === "choose" && (
        <Modal title="Что напечатаем?" close={close}>
          <div className="stack">
            {!products.length && <p>Товары временно недоступны</p>}
            {products.map((p) => (
              <button
                key={p.id}
                className="row pick"
                onClick={() => configure(p)}
              >
                <img className="thumb" src={picture(p.image)} alt="" />
                <b className="grow">{p.name}</b>
                <small>от {money(p.minimum * p.price)}</small>
                <ChevronRight />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {popup === "configure" && chosen && (
        <Modal title={chosen.name} close={close} wide>
          <Configure
            product={chosen}
            existing={cart[editing]}
            save={async (item) => {
              if (locked) return;
              if (editing < 0 && cart.length >= 20) {
                notify("Не более 20 позиций");
                open("cart");
                return;
              }
              await saveCart(
                editing < 0
                  ? [...cart, item]
                  : cart.map((c, i) => (i === editing ? item : c)),
              );
              open("cart");
            }}
          />
        </Modal>
      )}
      {popup === "cart" && (
        <Modal title="Корзина" close={close}>
          <Cart
            cart={cart}
            edit={(i) => {
              const p = products.find((x) => x.id === cart[i].quote.productId);
              if (p) configure(p, i);
              else {
                open("");
                notify("Товар снят с продажи");
              }
            }}
            remove={(i) => saveCart(cart.filter((_, k) => k !== i))}
            next={() => {
              refresh();
              login("checkout");
            }}
            back={() => go("home", true)}
          />
        </Modal>
      )}
      {popup === "checkout" && (
        <Modal title="Оформление заказа" close={close}>
          <Checkout
            balance={p?.balance ?? 0}
            cart={cart}
            user={user}
            settings={settings}
            back={() => open("cart")}
            requestKey={cartKey}
            locked={locked}
            lock={lock}
            done={async (o) => {
              finish(o);
              refresh();
              await saveCart([]);
              open("done");
            }}
          />
        </Modal>
      )}
      {popup === "done" && ordered && (
        <Modal title={"Заказ №" + ordered.id + " оформлен"} close={close}>
          <div className="empty">
            <CircleCheck size={56} color="#169457" />
            <h3>Спасибо, {ordered.name}!</h3>
            <p>
              К оплате при получении {money(ordered.total)}. Статус можно
              отслеживать в личном кабинете.
            </p>
            <button className="primary" onClick={() => go("orders")}>
              Мои заказы
              <ArrowRight />
            </button>
          </div>
        </Modal>
      )}
      {message && <div role="status">{message}</div>}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
