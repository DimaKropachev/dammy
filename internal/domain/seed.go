package domain

// Initial catalog is inserted once. Staff can then edit products independently.
func Samples() []Product {
	group := func(name string, choices ...Choice) Group { return Group{name, choices} }
	sides := group("Печать", Choice{"Односторонняя", 0}, Choice{"Двусторонняя", 250})
	finish := group("Ламинация", Choice{"Без ламинации", 0}, Choice{"Матовая", 300}, Choice{"Глянцевая", 260})
	return []Product{
		{Name: "Визитки", Category: "Полиграфия", Description: "Плотные визитки с полноцветной печатью. Для двусторонней печати добавьте обе стороны в один PDF или прикрепите два файла.", Image: "cards", Minimum: 100, Price: 590, Active: true, Options: []Group{
			group("Формат", Choice{"90 × 50 мм", 0}, Choice{"85 × 55 мм", 0}, Choice{"65 × 65 мм", 80}),
			group("Бумага", Choice{"Мелованная, 300 г/м²", 0}, Choice{"Дизайнерская, 350 г/м²", 450}), group("Цветность", Choice{"4+0 · лицевая сторона", 0}, Choice{"4+4 · обе стороны", 250}), finish, group("Скругление углов", Choice{"Без скругления", 0}, Choice{"Радиус 3 мм", 120})}},
		{Name: "Листовки", Category: "Полиграфия", Description: "Яркие флаеры для мероприятий, акций и рассылок.", Image: "flyers", Minimum: 100, Price: 420, Active: true, Options: []Group{
			group("Формат", Choice{"А6", 0}, Choice{"А5", 250}, Choice{"А4", 500}), group("Бумага", Choice{"Матовая, 130 г/м²", 0}, Choice{"Глянцевая, 170 г/м²", 120}), sides}},
		{Name: "Стикеры", Category: "Наклейки", Description: "Фигурная резка по контуру. Укажите линию реза отдельным слоем в PDF или оставьте отступ от рисунка.", Image: "stickers", Minimum: 20, Price: 1500, Active: true, Options: []Group{
			group("Размер", Choice{"50 × 50 мм", 0}, Choice{"80 × 80 мм", 500}, Choice{"100 × 100 мм", 950}),
			group("Основа", Choice{"Бумага", 0}, Choice{"Винил", 800}, Choice{"Прозрачная плёнка", 1200}), finish}},
		{Name: "Каталоги", Category: "Полиграфия", Description: "Многостраничные издания на скобе с плотной обложкой. Загрузите постраничный PDF вместе с обложкой.", Image: "books", Minimum: 10, Price: 24900, Active: true, Options: []Group{
			group("Формат", Choice{"А5", 0}, Choice{"А4", 14000}), group("Страниц", Choice{"12", 0}, Choice{"24", 12000}, Choice{"48", 25000}), group("Обложка", Choice{"Матовая", 0}, Choice{"Глянцевая", 2000})}},
		{Name: "Плакаты", Category: "Большой формат", Description: "Интерьерные постеры и афиши с детальной цветопередачей.", Image: "posters", Minimum: 1, Price: 35000, Active: true, Options: []Group{
			group("Формат", Choice{"А3", 0}, Choice{"А2", 25000}, Choice{"А1", 50000}, Choice{"А0", 100000}), group("Бумага", Choice{"Матовая, 180 г/м²", 0}, Choice{"Фотобумага, 220 г/м²", 15000})}},
		{Name: "Кружки", Category: "Сувениры", Description: "Белая керамическая кружка 330 мл с сублимационной печатью.", Image: "cups", Minimum: 1, Price: 55000, Active: true, Options: []Group{
			group("Область печати", Choice{"С одной стороны", 0}, Choice{"По кругу", 15000})}},
		{Name: "Шоперы", Category: "Текстиль", Description: "Хлопковая сумка 38 × 42 см с длинными ручками и вашим принтом.", Image: "bags", Minimum: 1, Price: 79000, Active: true, Options: []Group{group("Ткань", Choice{"Натуральный хлопок", 0}, Choice{"Белёный хлопок", 9000}), group("Принт", Choice{"А5", 0}, Choice{"А4", 17000})}},
		{Name: "Футболки", Category: "Текстиль", Description: "Хлопковая футболка свободного кроя с прямой печатью.", Image: "shirts", Minimum: 1, Price: 119000, Active: true, Options: []Group{group("Размер", Choice{"S", 0}, Choice{"M", 0}, Choice{"L", 0}, Choice{"XL", 0}), group("Принт", Choice{"А5", 0}, Choice{"А4", 20000}, Choice{"А3", 40000})}},
		{Name: "Буклеты", Category: "Полиграфия", Description: "Печать на обеих сторонах листа со сгибом. Загрузите внешнюю и внутреннюю стороны разворота.", Image: "booklets", Minimum: 50, Price: 2500, Active: true, Options: []Group{
			group("Формат", Choice{"А4", 0}, Choice{"А3", 1500}), group("Бумага", Choice{"Матовая, 150 г/м²", 0}, Choice{"Глянцевая, 170 г/м²", 500}), group("Цветность", Choice{"4+4", 0}), group("Фальцовка", Choice{"Один сгиб", 0}, Choice{"Два сгиба", 400})}},
	}
}
