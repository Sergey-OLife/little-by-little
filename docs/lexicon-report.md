# Кандидатный британский словарь Little by Little

Снимок на 2 декабря 2026 года. Сравнение с 2 620 словоформами курса на коммите `7d6719c`. [Кандидатный TSV](../reproducibility/lexicon/candidates.tsv)

| Показатель | Число |
| --- | ---: |
| Исходные частотные записи SUBTLEX‑UK | 160 022 |
| Отфильтровано | 63 825 |
| Осталось после фильтра | 96 197 |
| Взято по частоте | 6 200 |
| Совпало с текущим курсом | 2 305 |
| Формы курса вне списка | 315 |
| Дополнительные формы относительно курса | 3 895 |

| Причина исключения | Записей |
| --- | ---: |
| Имена собственные и названия | 61 175 |
| Написание вне формата токена курса | 2 105 |
| Аббревиатуры | 237 |
| Обсценные и грубые формы | 218 |
| Обрывки и одиночные буквы | 71 |
| Названия дней недели и месяцев | 19 |
| Дубли после нормализации | 0 |

## Источники и сверка

- **SUBTLEX‑UK.** Очищенное издание авторов, `SUBTLEX-UK.txt` внутри `SUBTLEX-UK.txt.zip`. `count` берётся из целочисленного `FreqCount` по всем британским телесубтитрам корпуса. У последней формы 1 323 употребления. SHA‑256 архива `e40d83af55eb85e9e2bc0d72e1022b10e47e31ff2086ad2edcc18292d6bd6616`. [Архив авторов](https://psychology.nottingham.ac.uk/subtlex-uk/SUBTLEX-UK.txt.zip) · [Van Heuven и соавторы, 2014](https://doi.org/10.1080/17470218.2013.850521)
- **New‑GSL Брезины и Габласовой.** Алфавитное приложение с зеркала Lextutor содержит все 2 494 позиции с рангами 1–2 494. После проверки формата и свёртки одинаковых написаний разных частей речи остаются 2 215 написаний, из них 2 045 встречаются в кандидатном списке. Это точное совпадение написаний, поэтому многие формы одного глагола выходят за пределы такой сверки с леммами. New‑GSL основан на четырёх корпусах, включая британские LOB, BNC и BE06. SHA‑256 приложения `ca98d3ebfd342dcf0af4c160524ac79dccb4aaaf37af60bb750e4c0487420f65`. [Приложение с зеркала](https://www.lextutor.ca/freq/lists_download/BREZINA_NGSL_alpha.docx) · [Brezina и Gablasova, 2015](https://doi.org/10.1093/applin/amt018)
- **BNC2014.** В списке словоформ LancsLex 858 450 частотных строк. В нём встречаются 6 195 из 6 200 кандидатов. Пять форм встречаются в SUBTLEX‑UK и отсутствуют в этой выгрузке BNC2014 — `wanna`, `gotta`, `d'you`, `innit`, `dunno`. SHA‑256 выгрузки `522ea69b2bb79fd7fef757b57e3df6405b00266ae38bf2ca80ef1a9311e529c7`. [LancsLex](https://lancslex.lancs.ac.uk/#wordlists) · [Список словоформ BNC2014](https://lancslex.lancs.ac.uk/lists/BNC2014-word_lowercase.tsv)

## Как получился список

1. У написания убрать крайние пробелы, привести его к нижнему регистру и потребовать совпадения всей строки с шаблоном токена из [проверки курса](../scripts/check-curriculum.mjs) `[a-z]+(?:['’][a-z]+)*`. После проверки внутренний типографский апостроф приводится к прямому. Дефисные и составные строки отбрасываются целиком. Для сравнения с курсом используются его написания в нижнем регистре.
2. Применить первую подходящую причину в порядке «формат → календарь → аббревиатура → обсценная лексика → обрывок → имя». Календарный фильтр проверяет также написание с отсечённым притяжательным `'s`. Из одиночных букв оставлены `a` и `i`. К списку аббревиатур добавляются однословные позиции с меткой `abr` из New‑GSL.
3. Для имён взять доминирующую метку `name` в столбце `DomPoS` с указанными ниже исключениями. Ручной список закрывает заведомые имена и названия телепередач, которые корпус иногда помечает как нарицательные. Список обсценной лексики включает выбранные грубые слова из справочника Ofcom и дополнительные словоформы для редакционного фильтра. [Справочник Ofcom, 2021](https://www.ofcom.org.uk/siteassets/resources/documents/research-and-data/tv-radio-and-on-demand-research/tv-research/offensive-language-quick-reference-guide.pdf)
4. Сложить счётчики для одинаковых нормализованных написаний, если они встретятся. Отсортировать по `count` по убыванию, при равенстве по написанию в порядке кодовых точек, и взять первые 6 200. `go`, `went` и `going` имеют собственные ранги. New‑GSL и BNC2014 используются для сверки покрытия.
5. В TSV `rank` идёт от 1 до 6 200, `source` имеет значение `SUBTLEX-UK` для каждой строки. Совпадения вычисляются как пересечение множеств. Выпавшие формы — разность «курс минус кандидаты», дополнительные — «кандидаты минус курс».

Фильтр работает по целому написанию. Из-за этого календарные омографы `may` и `march` исключены вместе с названиями месяцев. Доминирующая корпусная метка имени также исключает часть обычных слов с именным омографом, например `labour`. У оставленных форм счётчик охватывает все употребления соответствующего написания. Разделить их по значению этим способом нельзя.

<details>
<summary>Точные списки для повторения фильтра</summary>

`calendar`, `abbreviations`, `manual_names`, `name_exceptions` и `fragments` задают множества точных написаний. Для `taboo_stems` применяются только явно перечисленные суффиксы. Приоритет ручного списка имён выше исключений для междометий.

```python
calendar = set("""
january february march april may june july august september october november december
monday tuesday wednesday thursday friday saturday sunday
""".split())
abbreviations = set("""
aa ab abc ac ad afc ai ampm asap atm avg ba bbc bc bce bnp bp bsc bse bt cctv cd cds ceo ci cia
citv co corp covid cpi cpr cpu dc dj djs diy dna dpp ds dvd dvds ecg edf ee eeg efc efl eg emt en esp et
eta etc eu faa fa faq fbi fco fc fifa fm ftp ft fyi gcse gcses gdp gm gmt gp gps hgv hiv hm hms
hq hr hs html ibm icu id ids ie imf inc inq ip iq ir irs isbn isl itv jr kg kgs km kms kw
lb lbs lcd llb llp lse ltd mba mb md mep meps mi5 mi6 ml mot mp mph mps mr mrs ms
mt nato nba nbc ncaa nhs ni nic nif nspcc oap oaps oecd ok omg omr op ops ot pam pc pcs pdf phd
plc pm pms po pp ppe ppt pr ps pty pva pvs qc raf rbs rc rcs rfc rfu rh rn rna
rspca rss rtc sa sas sbs sc sci sd sec sgt si snp sos sr st sti std sw tb tbc tbh
tfl tmi tnt tptb tuc tv tvs twa uefa ufo ufos uk ukip un unesco unicef url usa usb usc
uss ussr utv uv vat vip vips viz vp vs wbc wc wwf www xi
""".split()) | set("apr aug dec feb fri jan jul jun mon nov oct sept thu thur thurs tue tues wed weds".split())
manual_names = set("""
alqaeda cbeebies cbbc eastenders eggheads wendy swansea syed cbeebie wales welshman scotsman
holby hollyoaks teletubbies newsnight eurovision emmerdale panorama eamon eoin copycats chugga neep
""".split())
name_exceptions = set("ah aha aye bye cheers er erm goodbye gosh hey hi hmm huh ooh shh uh wow yep d'you".split())
fragments = set("""
ain aren bout ca cos couldn da de di didn doesn don em fi gon haint hadn hasn haven hee hoo il ing
isn la le len ll ln na ne ol pre ra re sha shan shouldn stn taint th til ve wasn weren wi wo wouldn yer zou
""".split())
taboo_stems = set("""
arse arsehole asshole ass bastard bawbag bellend bitch bloodclaat bollock bumberclat bugger
chav choad clunge cock cocksucker crap cunt cum damn dick dickhead douchebag dyke effing faggot fag feck
frig fuck gash git gook hell jizz knobhead minge minger motherfucker muff nigger nigga nonce paki piss
prick punani pussy queer raghead retard scrote shag shite shit skank slag slapper slut sod
spastic spunk squaw tosser twat wank wanker wetback whore wop
""".split())
taboo_forms = set("""
bloody bint bollocks bullshit cockup crud crappier crappiest crappy cretin effed
fanny frigging frigged fucked fucker fuckers fucking fuckin fuckhead fuckheads fuk goddam
goddamn goddamned jackass jackasses jerkoff motherfucking pissed pissing pisshead
pissheads shitty shittier shittiest shitting shithead
shitheads shits shat dumbass smartass hardass sonofabitch asshat scumbag smeg
sodding shagged shagging buggered buggering twatting twatted
wanking wanked whoring whored whorish slags slagger horny boner boners tit tits boob boobs
boobies knob knobs milf milfs fannies pervert perverts
""".split())
taboo = taboo_forms | {stem + suffix for stem in taboo_stems for suffix in ("", "s", "es", "'s", "ed", "ing")}
```

</details>

## Проверка репозитория

В запрос на слияние входят только два новых файла. Базовые проверки курса прошли перед добавлением файлов. Общая проверка снимка перечисляет новые пути как лишние, поскольку она требует записать их в существующий `SHA256SUMS.txt`.
