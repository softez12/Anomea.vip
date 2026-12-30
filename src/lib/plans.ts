/**
 * Subscription plans shown in the "Купить подписку" modal.
 * Shared between the cabinet UI and the buy API so prices never drift.
 */
export interface Plan {
  id: string;
  name: string;
  months: number;
  price: number;
  oldPrice?: number;
  popular?: boolean;
  features: string[];
}

export const PLANS: Plan[] = [
  {
    id: "month",
    name: "1 месяц",
    months: 1,
    price: 299,
    features: ["Доступ ко всем материалам", "Апдейт-лог круга", "Закрытые рассылки"],
  },
  {
    id: "quarter",
    name: "3 месяца",
    months: 3,
    price: 799,
    oldPrice: 897,
    popular: true,
    features: [
      "Всё из тарифа «1 месяц»",
      "Приоритетная поддержка",
      "Ранний доступ к новинкам",
    ],
  },
  {
    id: "year",
    name: "12 месяцев",
    months: 12,
    price: 2499,
    oldPrice: 3588,
    features: [
      "Всё из тарифа «3 месяца»",
      "Максимальная выгода",
      "Личный статус в круге",
    ],
  },
];

export function getPlan(planId: string): Plan | undefined {
  return PLANS.find((p) => p.id === planId);
}

export function formatPrice(price: number): string {
  return `${price.toLocaleString("ru-RU")} ₽`;
}
