import json
import re
from pathlib import Path

build = Path(__file__).parent
out = Path('/workspace/sites/little-by-little/dist/data')
words = [row.split('\t')[0] for row in (build / 'ranked.tsv').read_text().splitlines()]
pairs = [item.split('=', 1) for row in (build / 'glosses.txt').read_text().splitlines() for item in row.split('|')]
assert len(set(words)) == len(words) == 1000
assert [word for word, gloss in pairs] == words and all(gloss for _, gloss in pairs)

path = build / 'dialogues.txt'
text = path.read_text()
edits = {
    'What is your name?|Как вас зовут?\nMy name is Joy.|Меня зовут Джой.': 'Do you live near here?|Вы живёте поблизости?\nYes. I live down the street.|Да. Я живу дальше по этой улице.',
    'Can you go a little slower?|Можете говорить немного медленнее?': 'Can you say it one word at a time?|Можете произнести по одному слову?',
    "Is it your sister's bag?|Это сумка твоей сестры?\nYes, I think it is hers.|Да, думаю, она её.": 'Does your sister have a red bag?|У твоей сестры есть красная сумка?\nYes, she does.|Да, есть.',
    'Чай со льдом?': 'Вода без льда',
    'Is the coffee included?|Кофе включён в цену?\nNo. The coffee is two dollars.|Нет. Кофе стоит два доллара.': 'How much is the coffee?|А сколько стоит кофе?\nThe coffee is two dollars.|Кофе стоит два доллара.',
    'Задержка поезда': 'До отправления поезда',
    'It leaves at six.|Он отправляется в шесть.': 'The train will leave at six.|Поезд отправится в шесть.',
    'Great. Where is the way up?|Отлично. Где можно подняться?': 'Great. Thank you for your help.|Отлично. Спасибо за помощь.',
    'It is twenty dollars.|Двадцать долларов.': 'It is ten dollars.|Десять долларов.',
    'No. It is closed today.|Нет. Сегодня он закрыт.\nCan we come back tomorrow?|Мы можем вернуться завтра?\nYes. It is open at nine tomorrow.|Да. Завтра он открыт в девять.': 'No. It will open tomorrow.|Нет. Он откроется завтра.\nWhat time does it open?|Во сколько он открывается?\nIt is open at nine tomorrow.|Завтра он будет открыт в девять.',
    'What are your plans for the summer?|Какие у тебя планы на лето?': 'What do you want to do this summer?|Что ты хочешь делать этим летом?',
    'No. My head hurts.|Нет. У меня болит голова.': 'No. I feel sick.|Нет. Мне плохо.',
    'It hurts here, in my back.|Болит здесь, в спине.': 'I have pain in my back.|У меня болит спина.',
    'Врачо': 'Врачу',
}
for old, new in edits.items():
    text = text.replace(old, new)
path.write_text(text)
dialogs = []
wordset = set(words)
tones = ['Знакомство', 'Дом и близкие', 'Еда', 'В городе и в дороге', 'Покупки и услуги', 'Планы и события', 'Самочувствие и помощь']
for i, block in enumerate(text.strip().split('\n\n'), 1):
    title, *turns = [line.split('|', 1) for line in block.splitlines()]
    name, topic = title
    assert topic == tones[(i-1)//10] and len(turns) == 4 and all(ru for _,ru in turns)
    for en, _ in turns:
        used = re.findall(r"[a-z]+(?:['’][a-z]+)?", en.lower())
        assert used and not set(used) - wordset, (i, en, set(used) - wordset)
    dialogs.append((name, topic, turns))
assert len(dialogs) == len({d[0] for d in dialogs}) == 70

def write_data(name, rows, note):
    file = out / (name + '.mjs')
    lines = [note, 'export const ' + name + ' = [']
    lines.extend('  ' + json.dumps(row, ensure_ascii=False) + ',' for row in rows)
    file.write_text('\n'.join([*lines, '];', '']))

write_data('wordbank', pairs,
    '// Frequency order derived from SUBTLEX-US. See SUBTLEX-US.txt for attribution and selection.')
write_data('conversations', dialogs, '// Original bilingual dialogues, four alternating turns each.')
print(f'{len(words)} words; {len(dialogs)} dialogues; {sum(len(turns) for _, _, turns in dialogs)} turns; every English token is in the word bank.')
