export const levels = {
  A0: { title: 'С нуля', description: 'Буквы, первые слова и фразы для знакомства.', color: 'lime' },
  A1: { title: 'Основы', description: 'Повседневные ситуации, простые вопросы и ответы.', color: 'lilac' },
  A2: { title: 'Элементарный', description: 'Поездки, планы и разговор о прошлом.', color: 'peach' },
};

function lesson(id, level, title, label, icon, color, note, material) {
  const cards = material.trim().split('\n').map((line, index) => {
    const [prompt, variants, example, translation, speech] = line.split('|');
    const answers = variants.split('/');
    return {
      id: id + '-' + (index + 1), lessonId: id, level, prompt,
      answers, example, translation, speech: speech || answers[0],
    };
  });
  return { id, level, title, label, icon, color, note, cards };
}

export const lessons = [
  lesson('hello', 'A0', 'Первые фразы', 'Приветствие и вежливость', 'handshake', 'lime',
    'Hello подходит для нейтрального приветствия. Hi звучит более неформально. Please ставят в начале или в конце просьбы.', `
Здравствуйте!|Hello!|Hello, Anna!|Здравствуйте, Анна!
Привет! (неформально)|Hi!|Hi, Sam!|Привет, Сэм!
До свидания!|Goodbye!/Bye!|Goodbye, Anna!|До свидания, Анна!
Доброе утро!|Good morning!|Good morning, Tom!|Доброе утро, Том!
Добрый вечер!|Good evening!|Good evening, everyone!|Добрый вечер всем!
Спасибо!|Thank you!/Thanks!|Thank you for your help.|Спасибо за помощь.
Пожалуйста (в просьбе)|Please|Water, please.|Воды, пожалуйста.
Пожалуйста (в ответ на спасибо)|You're welcome.|Thank you! — You're welcome.|Спасибо! — Пожалуйста.
Извините (чтобы привлечь внимание)|Excuse me.|Excuse me, are you Peter?|Извините, вы Питер?
Увидимся позже!|See you later!|Bye! See you later.|Пока! Увидимся позже.
`),
  lesson('alphabet', 'A0', 'Английский алфавит', 'Буквы и их названия', 'abc', 'lilac',
    'У буквы есть название и звуки, которые она обозначает в словах. В этом уроке тренируем названия букв. В конце алфавита Z называют zed в британском английском и zee в американском.', `
Буква «эй»|A|A is for apple.|A — первая буква слова apple.
Буква «би»|B|B is for book.|B — первая буква слова book.
Буква «си»|C|C is for cat.|C — первая буква слова cat.
Буква «ди»|D|D is for dog.|D — первая буква слова dog.
Буква «и» (долгий звук)|E|E is for egg.|E — первая буква слова egg.
Буква «эф»|F|F is for fish.|F — первая буква слова fish.
Буква «джи»|G|G is for green.|G — первая буква слова green.
Буква «эйч»|H|H is for house.|H — первая буква слова house.
Буква «ай»|I|I is for ice.|I — первая буква слова ice.
Буква «джей»|J|J is for juice.|J — первая буква слова juice.
Буква «кей»|K|K is for key.|K — первая буква слова key.
Буква «эл»|L|L is for lemon.|L — первая буква слова lemon.
Буква «эм»|M|M is for milk.|M — первая буква слова milk.
Буква «эн»|N|N is for name.|N — первая буква слова name.
Буква «оу»|O|O is for orange.|O — первая буква слова orange.
Буква «пи»|P|P is for pen.|P — первая буква слова pen.
Буква «кью»|Q|Q is for question.|Q — первая буква слова question.
Буква «ар»|R|R is for red.|R — первая буква слова red.
Буква «эс»|S|S is for sun.|S — первая буква слова sun.
Буква «ти»|T|T is for tea.|T — первая буква слова tea.
Буква «ю»|U|U is for umbrella.|U — первая буква слова umbrella.
Буква «ви»|V|V is for van.|V — первая буква слова van.
Буква «дабл-ю»|W|W is for water.|W — первая буква слова water.
Буква «экс»|X|X is the last letter in box.|X — последняя буква слова box.
Буква «уай»|Y|Y is for yellow.|Y — первая буква слова yellow.
Буква «зед» или «зи»|Z|Z is for zoo.|Z — первая буква слова zoo.
`),
  lesson('numbers', 'A0', 'Числа 1–10', 'Счёт и количество', 'numbers', 'peach',
    'В английском числительное стоит перед существительным. Сравните one book и two books.', `
один|one|One apple, please.|Одно яблоко, пожалуйста.
два|two|I have two cats.|У меня две кошки.
три|three|Three tickets, please.|Три билета, пожалуйста.
четыре|four|I need four cups.|Мне нужны четыре чашки.
пять|five|I have five books.|У меня пять книг.
шесть|six|There are six chairs.|Там шесть стульев.
семь|seven|I get up at seven.|Я встаю в семь.
восемь|eight|The bus leaves at eight.|Автобус отправляется в восемь.
девять|nine|The shop opens at nine.|Магазин открывается в девять.
десять|ten|I have ten minutes.|У меня десять минут.
`),
  lesson('introductions', 'A0', 'Знакомство', 'Имя, страна и самочувствие', 'translate', 'blue',
    'Представляйтесь с помощью My name is … или I’m …. Местоимение I всегда пишется с большой буквы.', `
Меня зовут Анна.|My name is Anna./I'm Anna./I am Anna.|Hi! My name is Anna.|Привет! Меня зовут Анна.
Как вас зовут?|What's your name?/What is your name?|Hello! What's your name?|Здравствуйте! Как вас зовут?
Приятно познакомиться.|Nice to meet you.|Hi, Max! Nice to meet you.|Привет, Макс! Приятно познакомиться.
Как дела?|How are you?|Hi, Mia. How are you?|Привет, Миа. Как дела?
Хорошо, спасибо.|I'm fine, thanks./I'm fine, thank you./Fine, thanks.|I'm fine, thanks. And you?|Хорошо, спасибо. А у тебя?
Откуда вы?|Where are you from?|Where are you from, Alex?|Откуда вы, Алекс?
Я из России.|I'm from Russia./I am from Russia.|I'm from Russia. And you?|Я из России. А вы?
Я не понимаю.|I don't understand./I do not understand.|Sorry, I don't understand.|Извините, я не понимаю.
Повторите, пожалуйста.|Please repeat./Can you repeat, please?/Could you repeat that, please?|Can you repeat, please?|Повторите, пожалуйста.
Да.|Yes.|Are you Anna? — Yes.|Вы Анна? — Да.
Нет.|No.|Are you Sam? — No.|Вы Сэм? — Нет.
`),
  lesson('things', 'A0', 'Вещи вокруг нас', 'Знакомые предметы и цвета', 'explore', 'pink',
    'Ставьте цвет перед предметом. A red bag — красная сумка. Перед гласным звуком используйте an, как в an orange.', `
книга|book/a book|This is my book.|Это моя книга.
ручка (для письма)|pen/a pen|I need a pen.|Мне нужна ручка.
ключ|key/a key|Where is my key?|Где мой ключ?
сумка|bag/a bag|This is a big bag.|Это большая сумка.
телефон|phone/a phone|My phone is here.|Мой телефон здесь.
красный|red|It's a red bag.|Это красная сумка.
синий или голубой|blue|My pen is blue.|Моя ручка синяя.
зелёный|green|I have a green book.|У меня зелёная книга.
белый|white|It's a white cup.|Это белая чашка.
чёрный|black|His phone is black.|Его телефон чёрный.
`),
  lesson('to-be', 'A1', 'Глагол to be', 'Описание себя и других', 'translate', 'lilac',
    'В настоящем времени используйте I am, he / she / it is, we / you / they are. В вопросе ставьте am, is или are перед подлежащим.', `
I ___ ready.|am|'I am ready,' said Mia.|«Я готова», — сказала Миа.
She ___ a student.|is|She is a student in London.|Она студентка в Лондоне.
They ___ at home.|are|They are at home today.|Сегодня они дома.
___ you tired?|Are|Are you tired after work?|Ты устал после работы?
___ he your brother?|Is|Is he your brother or your friend?|Это твой брат или твой друг?
We ___ not late.|are|We are not late today.|Сегодня мы не опаздываем.
Я не дома.|I'm not at home./I am not at home./I'm not home.|I'm not at home now.|Сейчас я не дома.
Он занят?|Is he busy?|Is he busy this morning?|Он занят сегодня утром?
Мне двадцать лет.|I'm twenty./I'm twenty years old./I am twenty years old./I am twenty.|I'm twenty, and my sister is eighteen.|Мне двадцать, а моей сестре восемнадцать.
Где ты?|Where are you?|Where are you right now?|Где ты сейчас?
`),
  lesson('routine', 'A1', 'Мой обычный день', 'Привычки и Present Simple', 'wb_sunny', 'peach',
    'Для привычек используйте Present Simple. После he, she, it обычно добавляется -s. После does глагол остаётся в начальной форме.', `
вставать (с кровати)|get up/to get up|I get up at seven.|Я встаю в семь.
завтракать|have breakfast/to have breakfast|We have breakfast together.|Мы завтракаем вместе.
идти на работу|go to work/to go to work|I go to work at eight.|Я иду на работу в восемь.
ложиться спать|go to bed/to go to bed|I go to bed at ten.|Я ложусь спать в десять.
каждый день|every day|She reads every day.|Она читает каждый день.
She ___ English every day. (study)|studies|She studies English every day.|Она изучает английский каждый день.
He ___ at home. (work)|works|He works at home on Fridays.|По пятницам он работает дома.
___ you work on Sundays?|Do|Do you work on Sundays?|Вы работаете по воскресеньям?
___ he live here?|Does|Does he live near the park?|Он живёт рядом с парком?
She doesn't ___ coffee. (drink)|drink|She doesn't drink coffee at night.|Она не пьёт кофе вечером.
`),
  lesson('cafe', 'A1', 'В кафе', 'Еда, напитки и заказ', 'coffee', 'lime',
    'I’d like … — вежливый способ заказать что-либо. Can I have …? тоже естественно звучит в кафе.', `
вода|water|Can I have some water?|Можно воды?
чай с молоком|tea with milk|I'd like tea with milk.|Я бы хотел чай с молоком.
чашка кофе|a cup of coffee/cup of coffee|Can I have a cup of coffee?|Можно чашку кофе?
сэндвич|a sandwich/sandwich|I'd like a cheese sandwich.|Я бы хотел сэндвич с сыром.
меню|menu/the menu|Can I see the menu?|Можно посмотреть меню?
счёт (британский английский)|bill/the bill|Could we have the bill, please?|Можно нам счёт, пожалуйста?
Можно мне кофе?|Can I have a coffee?/Could I have a coffee?/Can I have coffee?|Can I have a coffee, please?|Можно мне кофе, пожалуйста?
Я бы хотел чай.|I'd like some tea./I would like some tea./I'd like tea./I'd like a tea.|I'd like tea with lemon.|Я бы хотел чай с лимоном.
Сколько это стоит?|How much is it?/How much does it cost?|How much is it with milk?|Сколько это стоит с молоком?
С собой, пожалуйста. (британский английский)|To take away, please./Take away, please./Takeaway, please.|Two coffees to take away, please.|Два кофе с собой, пожалуйста.
`),
  lesson('family', 'A1', 'Семья и друзья', 'Близкие и притяжательные слова', 'handshake', 'pink',
    'Перед существительным используйте my, your, his, her, our или their. Выбор his или her зависит от того, кому принадлежит предмет.', `
моя мама|my mother/my mum/my mom|My mother lives in Kazan.|Моя мама живёт в Казани.
мой папа|my father/my dad|My father cooks very well.|Мой папа очень хорошо готовит.
её сестра|her sister|Her sister is a doctor.|Её сестра — врач.
его брат|his brother|His brother works here.|Его брат работает здесь.
их родители|their parents|Their parents are at home.|Их родители дома.
наша семья|our family|Our family has a dog.|В нашей семье есть собака.
твой друг|your friend|Is he your friend?|Он твой друг?
Это моя сестра.|This is my sister.|This is my sister, Lena.|Это моя сестра Лена.
У меня двое детей.|I have two children./I've got two children.|I have two children, a son and a daughter.|У меня двое детей, сын и дочь.
У тебя есть братья или сёстры?|Do you have any brothers or sisters?/Do you have brothers or sisters?/Have you got any brothers or sisters?|Do you have any brothers or sisters, Kate?|Кейт, у тебя есть братья или сёстры?
`),
  lesson('town', 'A1', 'В городе', 'Места и простые направления', 'route', 'blue',
    'Используйте Where is …? для одного места. There is говорит о наличии одного объекта, а There are — нескольких.', `
аптека|pharmacy/a pharmacy|There's a pharmacy near here.|Здесь рядом есть аптека.
вокзал (железнодорожный)|train station/a train station/the train station/railway station|The train station is near the park.|Вокзал рядом с парком.
автобусная остановка|bus stop/a bus stop|The bus stop is over there.|Автобусная остановка вон там.
рядом с|next to/beside/near|The shop is next to the bank.|Магазин рядом с банком.
напротив|opposite/across from|The cafe is opposite the park.|Кафе находится напротив парка.
Идите прямо.|Go straight./Go straight ahead.|Go straight to the park.|Идите прямо до парка.
Поверните налево.|Turn left.|Turn left at the bank.|Поверните налево у банка.
Где банк?|Where is the bank?/Where's the bank?|Excuse me, where's the bank?|Извините, где банк?
Здесь есть парк.|There is a park here./There's a park here.|There's a park here, near my home.|Здесь есть парк, рядом с моим домом.
Здесь две аптеки.|There are two pharmacies here.|There are two pharmacies here and one bank.|Здесь две аптеки и один банк.
`),
  lesson('past', 'A2', 'Что было вчера', 'Действия в Past Simple', 'schedule', 'peach',
    'Для законченных действий в прошлом используйте Past Simple. У правильных глаголов добавляется -ed, у неправильных меняется форма. После did или didn’t нужна начальная форма.', `
I ___ to the cinema yesterday. (go)|went|I went to the cinema yesterday.|Я ходил в кино вчера.
We ___ pizza last night. (eat)|ate|We ate pizza after the film.|Мы ели пиццу после фильма.
She ___ a new jacket. (buy)|bought|She bought a new jacket last Friday.|В прошлую пятницу она купила новую куртку.
He ___ TV yesterday. (watch)|watched|He watched TV after dinner.|После ужина он смотрел телевизор.
They ___ us last weekend. (visit)|visited|They visited us last weekend.|Они навестили нас в прошлые выходные.
I ___ at home last night. (be)|was|I was at home last night.|Вчера вечером я был дома.
We ___ tired after the trip. (be)|were|We were tired after the trip.|Мы устали после поездки.
Did you ___ the film? (like)|like|Did you like the film on Saturday?|Тебе понравился фильм в субботу?
I didn't ___ my keys. (find)|find|I didn't find my keys yesterday.|Я не нашёл ключи вчера.
Что ты делал вчера?|What did you do yesterday?|What did you do yesterday after work?|Что ты делал вчера после работы?
`),
  lesson('travel', 'A2', 'В поездке', 'Билеты, багаж и жильё', 'explore', 'blue',
    'На вокзале a single ticket — билет в одну сторону, a return ticket — туда и обратно. В отеле можно начать с I have a reservation.', `
билет в одну сторону|a single ticket/single ticket/a one-way ticket/one-way ticket|A single ticket to Oxford, please.|Билет в одну сторону до Оксфорда, пожалуйста.
билет туда и обратно|a return ticket/return ticket/a round-trip ticket/round-trip ticket|I'd like a return ticket to London.|Мне нужен билет до Лондона и обратно.
посадочный талон|boarding pass/a boarding pass|Here's your boarding pass.|Вот ваш посадочный талон.
багаж|luggage/baggage|Where can I leave my luggage?|Где можно оставить багаж?
платформа № 3|platform three/platform 3|The train leaves from platform three.|Поезд отправляется с третьей платформы.
Во сколько отправляется поезд?|What time does the train leave?/When does the train leave?|What time does the train leave for Oxford?|Во сколько отправляется поезд до Оксфорда?
У меня забронирован номер.|I have a reservation./I have a booking./I've got a reservation.|Hello, I have a reservation for two nights.|Здравствуйте, у меня забронирован номер на две ночи.
номер на двоих (с двуспальной кроватью)|a double room/double room|I'd like a double room, please.|Мне нужен номер с двуспальной кроватью.
Завтрак включён?|Is breakfast included?|Is breakfast included in the price?|Завтрак включён в цену?
Не могли бы вы показать мне на карте?|Could you show me on the map?/Can you show me on the map?|Could you show me the hotel on the map?|Не могли бы вы показать мне отель на карте?
`),
  lesson('plans', 'A2', 'Планы на выходные', 'Намерения с be going to', 'calendar_today', 'lilac',
    'Для намерений можно использовать am, is или are + going to + глагол. Например, We’re going to stay at home.', `
в эти выходные|this weekend|I'm going to rest this weekend.|Я собираюсь отдохнуть в эти выходные.
на следующей неделе|next week|We're going to meet next week.|Мы собираемся встретиться на следующей неделе.
I'm going ___ visit my friends.|to|I'm going to visit my friends tomorrow.|Я собираюсь навестить друзей завтра.
They ___ going to cook dinner.|are|They are going to cook dinner at home.|Они собираются приготовить ужин дома.
She ___ going to take the bus.|is|She is going to take the bus in the morning.|Утром она собирается поехать на автобусе.
Я собираюсь остаться дома.|I'm going to stay at home./I am going to stay at home./I'm going to stay home.|I'm going to stay at home this evening.|Я собираюсь остаться дома сегодня вечером.
Ты собираешься работать завтра?|Are you going to work tomorrow?|Are you going to work tomorrow morning?|Ты собираешься работать завтра утром?
Что вы собираетесь делать?|What are you going to do?|What are you going to do this weekend?|Что вы собираетесь делать в эти выходные?
Давай сходим на прогулку.|Let's go for a walk./Let us go for a walk.|Let's go for a walk after lunch.|Давай сходим на прогулку после обеда.
Хорошая идея.|Good idea./That's a good idea.|Good idea. Let's meet at two.|Хорошая идея. Давай встретимся в два.
`),
  lesson('shops', 'A2', 'За покупками', 'Размеры, цены и сравнения', 'shopping_bag', 'pink',
    'В сравнении короткие прилагательные часто получают -er, а длинные употребляются с more. После сравнительной формы ставьте than. Good меняется на better.', `
Можно примерить это?|Can I try this on?/Could I try this on?|Can I try this jacket on?|Можно примерить эту куртку?
У вас есть размер побольше?|Do you have a larger size?/Do you have a bigger size?/Have you got a larger size?|Do you have a larger size in blue?|У вас есть размер побольше в синем цвете?
Это слишком дорого.|It's too expensive./It is too expensive./This is too expensive.|It's nice, but it's too expensive.|Это красиво, но слишком дорого.
Эта сумка дешевле.|This bag is cheaper.|This bag is cheaper than that one.|Эта сумка дешевле той.
Эта куртка лучше.|This jacket is better.|This jacket is better for cold weather.|Эта куртка лучше подходит для холодной погоды.
It's more ___ than the blue one. (дорогой)|expensive|It's more expensive than the blue one.|Это дороже, чем синяя модель.
This shirt is ___ than that one. (small)|smaller|This shirt is smaller than that one.|Эта рубашка меньше той.
Я возьму это.|I'll take it./I will take it./I'll take this.|I like this one. I'll take it.|Мне нравится эта вещь. Я её возьму.
Можно оплатить картой?|Can I pay by card?/Could I pay by card?/Can I pay with a card?/Can I pay with my card?|Can I pay by card, please?|Можно оплатить картой?
Можно мне чек?|Can I have a receipt?/Could I have a receipt?/Can I get a receipt?|Could I have a receipt, please?|Можно мне чек, пожалуйста?
`),
  lesson('health', 'A2', 'Самочувствие', 'Симптомы и советы с should', 'info', 'lime',
    'Чтобы дать совет, используйте should + начальная форма глагола. В отрицании употребляйте shouldn’t + глагол.', `
У меня болит голова.|I have a headache./I've got a headache.|I have a headache today.|Сегодня у меня болит голова.
У меня болит горло.|I have a sore throat./I've got a sore throat.|I have a sore throat and a cough.|У меня болит горло и есть кашель.
У меня температура.|I have a fever./I've got a fever./I have a temperature.|I have a fever, so I'm staying at home.|У меня температура, поэтому я остаюсь дома.
Я плохо себя чувствую.|I don't feel well./I am not feeling well./I'm not feeling well.|I don't feel well this morning.|Сегодня утром я плохо себя чувствую.
кашель|a cough/cough|I've had a cough for two days.|Я кашляю уже два дня.
В чём дело?|What's wrong?/What is wrong?/What's the matter?|What's wrong? You look tired.|В чём дело? Ты выглядишь уставшим.
Тебе стоит отдохнуть.|You should rest./You should get some rest.|You should rest this afternoon.|Тебе стоит отдохнуть сегодня днём.
You ___ drink some water. (стоит)|should|You should drink some water.|Тебе стоит выпить воды.
Совет «не стоит»: You ___ go to work today.|shouldn't/should not|You shouldn't go to work today.|Тебе не стоит идти на работу сегодня.
Мне нужно записаться на приём.|I need to make an appointment./I need to book an appointment.|I need to make an appointment with a doctor.|Мне нужно записаться к врачу.
`),
];

export const allCards = lessons.flatMap(lesson => lesson.cards);
export const cardById = new Map(allCards.map(card => [card.id, card]));
export const lessonById = new Map(lessons.map(lesson => [lesson.id, lesson]));
