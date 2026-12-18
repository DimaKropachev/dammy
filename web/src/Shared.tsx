import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, MapPin, Truck, Wallet, FileCheck2, ArrowRight } from "lucide-react";
import { api, money, type Settings, type User } from "./model";

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div className="inside">
        <div className="spread head">
          <h2>{title}</h2>
          <button className="icon" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Auth({ done, sms }: { done: (u: User) => void; sms: string }) {
  const [register, toggle] = useState(false),
    [error, set] = useState(""),
    [busy, wait] = useState(false);
  const [sent, send] = useState(false),
    [demo, show] = useState("");
  const request = register && !!sms && !sent;
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        set("");
        wait(true);
        const values = Object.fromEntries(new FormData(e.currentTarget));
        try {
          if (request) {
            const response = await api<{ demoCode: string }>("code", {
              phone: values.phone,
            });
            send(true);
            show(response.demoCode);
          } else done(await api(register ? "register" : "login", values));
        } catch (err) {
          set((err as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <p>
        {register
          ? "Создайте аккаунт, чтобы получать бонусы и повторять заказы."
          : "Войдите, чтобы посмотреть свои заказы, макеты и бонусы."}
      </p>
      {register && (
        <label>
          Имя
          <input required maxLength={80} name="name" autoComplete="name" />
        </label>
      )}
      <label>
        {register ? "Электронная почта" : "Телефон или почта"}
        <input
          name="email"
          type={register ? "email" : "text"}
          required
          autoComplete="username"
          placeholder="mail@example.ru"
        />
      </label>
      {register && sms && (
        <label>
          Телефон
          <input
            type="tel"
            name="phone"
            readOnly={sent}
            required
            autoComplete="tel"
            placeholder="+7 999 123-45-67"
          />
        </label>
      )}
      {sent && (
        <>
          <div className="box">
            {demo ? (
              <>
                Демо · SMS не отправлялось. Код <b data-testid="demo">{demo}</b>
              </>
            ) : (
              "Проверьте SMS. Код действует 5 минут."
            )}
          </div>
          <label>
            Код подтверждения
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoComplete="one-time-code"
            />
          </label>
          <button
            type="button"
            className="link"
            onClick={() => {
              send(false);
              set("");
            }}
          >
            Изменить номер или запросить код повторно
          </button>
        </>
      )}
      {!request && (
        <label>
          Пароль
          <input
            required
            minLength={8}
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            placeholder="От 8 символов"
          />
        </label>
      )}
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={busy}>
        {request ? "Получить код" : register ? "Зарегистрироваться" : "Войти"}
        <ArrowRight />
      </button>
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={() => {
          toggle(!register);
          send(false);
          set("");
        }}
      >
        {register ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
      </button>
    </form>
  );
}

export function Info({
  settings,
  delivery,
}: {
  settings: Settings;
  delivery: boolean;
}) {
  return (
    <div className="stack info">
      {delivery ? (
        <>
          <h3>
            <MapPin />
            Бесплатный самовывоз
          </h3>
          <p>
            {settings.pickup}. Дождитесь статуса «Готов» и назовите номер заказа
            при получении.
          </p>
          <h3>
            <Truck />
            Курьер по городу · {money(settings.courier)}
          </h3>
          <p>
            Доставляем в пределах города типографии. Менеджер согласует время по
            телефону после печати.
          </p>
          <h3>
            <Wallet />
            Оплата при получении
          </h3>
          <p>
            Банковской картой через терминал или наличными. Обычная печать
            занимает 3 рабочих дня, срочная — 1 рабочий день после проверки
            макета.
          </p>
        </>
      ) : (
        <>
          <h3>
            <FileCheck2 />
            PDF, PNG или JPEG
          </h3>
          <p>
            До 5 файлов на позицию, по 10 МБ каждый. Суммарно до 40 МБ на заказ.
            Проверяем формат и размер автоматически. Менеджер может скачать
            макет и проверить его перед печатью. После выдачи файлы остаются в
            истории для повторных заказов. Автоматическое удаление не настроено.
          </p>
          <h3>Подготовка к печати</h3>
          <p>
            Задайте размер 1:1, разрешение 300 dpi и вылеты 3 мм с каждой
            стороны для обрезной продукции. Отступите ещё 4 мм от края до важных
            надписей.
          </p>
          <p>
            Многостраничные макеты сохраните в одном PDF. Встройте шрифты или
            переведите текст в кривые. Для двусторонней печати обозначьте
            лицевую и оборотную стороны.
          </p>
        </>
      )}
    </div>
  );
}
