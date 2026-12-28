# Децентралізована ідентичність із поведінковою біометрією

## ЛР 4. Фінальна версія v1.0.0

[Експерименти та відтворення](lab4/README.md) · [План](lab4/PLAN.md) · [Виміри та 15 графіків](docs/lr4) · [Діаграма компонентів](docs/lr3/components.png)

Гаманець підписує запит. API звіряє ключ через Identity та посвідчення через Credentials. Оракул обчислює ризик за допомогою MLP і записує бал, версію моделі та хеш пакета в Risk. Аудитор читає події з мережі. Для порівняння стенд підтримує окремий HTTP-сценарій із SQLite.

Для демонстрації з чистої копії виконайте `npm.cmd ci`, потім `npm.cmd run lab3`. Відкрийте http://127.0.0.1:8794/. В іншому терміналі виконайте `node lab4/verify.js` для перевірки п’яти квитанцій Sepolia без нових підписів. У локальній мережі використовуйте лише тестові дані. Час до першої квитанції setPolicy у Sepolia мав медіану 9,571 с.


## ЛР 3. Вхід за ритмом набору
[Інструкція та сценарій](lab3/README.md) · [Картка MLP](ml/README.md) · [API](lab3/API.md) · [Результати та діаграми](docs/lr3)

З кореня проєкту з Node.js 24:

~~~powershell
npm.cmd ci
npm.cmd run lab3
~~~

Відкрийте http://127.0.0.1:8794/ та виберіть тестовий гаманець. Модель уже навчена. Мережа Hardhat працює локально. Два вектори демонструють вхід і вимогу додаткового підтвердження. Для тестів у другому терміналі виконайте `node --test lab3/test.js`. Для навчання за даними CMU використайте `python ml/train.py` після встановлення залежностей з ml/requirements.txt.


## ЛР 2. Реєстр DID, посвідчення та оцінка ризику
[Інструкція запуску, тестування та верифікації](docs/lr2/README.md) · [Класи](docs/lr2/classes.png) · [Стани](docs/lr2/states.png) · [Результати](results)

Node.js 24. Виконайте npm.cmd ci, npm.cmd test та npm.cmd run demo. У локальній мережі пройдено 66 тестів. Покриття рядків і гілок трьох власних контрактів становить 100 %. Оракул використовує тестові бали.

| Контракт | Hardhat, chain ID 31337 |
|---|---|
| Identity | 0x5FbDB2315678afecb367f032d93F642f64180aa3 |
| Credentials | 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512 |
| Risk | 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0 |

## Ethereum Sepolia (11155111)

| Контракт | Адреса в Etherscan | Блок і транзакція | Газ | Код |
|---|---|---:|---:|---|
| Identity | [0x8E3Bd7A6EcbA6ff0b30A66a201909D9528526205](https://sepolia.etherscan.io/address/0x8E3Bd7A6EcbA6ff0b30A66a201909D9528526205#code) | [12431432](https://sepolia.etherscan.io/tx/0x43c1aa0d1ba09f15f9fc78a96a3811d215204ad7a430f293bcd3549d8920c8f1) | 5123841 | [Sourcify](https://repo.sourcify.dev/11155111/0x8E3Bd7A6EcbA6ff0b30A66a201909D9528526205/) |
| Credentials | [0x363E8e95343956aA0AD025324d5550B3db3c5dC3](https://sepolia.etherscan.io/address/0x363E8e95343956aA0AD025324d5550B3db3c5dC3#code) | [12431443](https://sepolia.etherscan.io/tx/0x9bf1f91deb196d58b9997f6f56aaddf195cee2ca0157af69a3d48eade775bdff) | 3734147 | [Sourcify](https://repo.sourcify.dev/11155111/0x363E8e95343956aA0AD025324d5550B3db3c5dC3/) |
| Risk | [0x24BC40ea9F29262360953c143e61543bD375BFBd](https://sepolia.etherscan.io/address/0x24BC40ea9F29262360953c143e61543bD375BFBd#code) | [12431447](https://sepolia.etherscan.io/tx/0xba28073c679ef4782f25023b6fd5ce13a1984d7770a8f975c16d714c2db2f4f9) | 4242703 | [Sourcify](https://repo.sourcify.dev/11155111/0x24BC40ea9F29262360953c143e61543bD375BFBd/) |

[Квитанції](results/sepolia.json) містять хеші трьох транзакцій створення. Звірено байткод і параметри конструкторів. Credentials і Risk посилаються на той самий Identity. Команда npm.cmd run demo відтворює вхід локально, без витрат Sepolia ETH. Повторне розгортання для перегляду не потрібне.


## ЛР 1. Аналіз та проєктування
[Виконаний ноутбук](notebooks/CMU_EDA.ipynb) та проєктна документація.

## Відтворення на Windows
У корені розпакованого проєкту запустіть PowerShell. Використано Python 3.12.
~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m jupyterlab notebooks/CMU_EDA.ipynb
~~~
Виберіть ядро створеного середовища та Run All. Перший запуск завантажує [CMU](https://www.cs.cmu.edu/~keystroke/) та звіряє контрольну суму. Якщо мережа недоступна, покладіть оригінал DSL-StrongPasswordData.csv під назвою CMU.csv у notebooks/data. Дані не додаються до Git. Джерело: Killourhy K., Maxion R. Comparing Anomaly-Detection Algorithms for Keystroke Dynamics. DSN 2009. https://doi.org/10.1109/DSN.2009.5270346

## Виміряний результат
51 учасник, 20 400 записів. Манхеттенська відстань до медіанного шаблону, сесії 1-5 для шаблону, 6 для порога, 7-8 для тесту. Макросередні EER 19,71 %, ROC-AUC 0,86023, FAR 21,49 %, FRR 22,25 %. Пороги з валідації не перевизначаються на тесті. Метод не використовується як єдиний фактор доступу.

## Структура
- docs - [специфікація](docs/design.md), 8 схем PlantUML (.puml і .png), 7 графіків.
- notebooks - первинний аналіз і базовий метод.
- contracts, tests - контракти та перевірки ЛР 2.
- ml, lab3, docs/lr3 - навчання, інтерфейс, оракул і результати ЛР 3. Заглушка scripts/oracle.js використовується лише в ЛР 2.

Для відтворення діаграм виконайте java -jar plantuml.jar "docs/*.puml" із PlantUML 1.2025.4. Налаштування .env.example описують майбутні компоненти. Для ноутбука .env не потрібен.
