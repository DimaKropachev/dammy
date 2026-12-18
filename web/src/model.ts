export type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  phone?: string;
  verified?: boolean;
};
export type Settings = { sms: string; pickup: string; courier: number };
export type Product = {
  id: number;
  name: string;
  category: string;
  description: string;
  image: string;
  minimum: number;
  price: number;
  version: number;
  active: boolean;
  options: { name: string; choices: { name: string; extra: number }[] }[];
};
export type Selection = {
  productId: number;
  version: number;
  quantity: number;
  choices: number[];
  rush: boolean;
};
export type Quote = Selection & {
  name: string;
  image: string;
  details: string[];
  amount: number;
};
export type CartItem = { quote: Quote; files: File[] };
export type Order = {
  id: number;
  email: string;
  name: string;
  phone: string;
  comment: string;
  delivery: string;
  address: string;
  payment: string;
  total: number;
  shipping: number;
  spent: number;
  history: { status: string; at: string }[];
  lines: (Quote & { files: { id: string; name: string }[] })[];
};
export type Data = { products: Product[]; user: User; settings: Settings };
export const money = (n: number) => (n / 100).toLocaleString("ru-RU") + " ₽";
export const picture = (key: string) => "/" + key + ".jpg";
export function selection({
  productId,
  version,
  quantity,
  choices,
  rush,
}: Selection) {
  return { productId, version, quantity, choices, rush };
}
export async function api<T>(
  url: string,
  data?: unknown,
  method = data ? "POST" : "GET",
): Promise<T> {
  const res = await fetch("/api/" + url, {
    method,
    headers:
      data && !(data instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {},
    body: data instanceof FormData ? data : JSON.stringify(data),
  }).catch(() => {
    throw Error("Сервер недоступен. Проверьте подключение");
  });
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("expired"));
    throw Error((await res.text()).trim());
  }
  return res.json();
}
export const total = (cart: CartItem[]) =>
  cart.reduce((n, x) => n + x.quote.amount, 0);

type CartSnapshot = { items: CartItem[]; key: string };
export function cartDB(save?: CartSnapshot): Promise<CartSnapshot> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("printly", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("cart");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("cart", save ? "readwrite" : "readonly");
      const store = tx.objectStore("cart");
      const req = save ? store.put(save, "items") : store.get("items");
      tx.oncomplete = () => {
        db.close();
        const result = save ?? req.result;
        resolve(
          result && !Array.isArray(result)
            ? result
            : { items: result ?? [], key: crypto.randomUUID() },
        );
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
