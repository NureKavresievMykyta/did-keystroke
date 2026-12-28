# Децентралізована ідентичність із поведінковою біометрією

## ЛР 2. Реєстр DID, посвідчення та оцінка ризику
[Інструкція запуску, тестування та верифікації](docs/lr2/README.md) · [Класи](docs/lr2/classes.png) · [Стани](docs/lr2/states.png) · [Результати](results)

Node.js 24. Виконайте npm.cmd ci, npm.cmd test та npm.cmd run demo. У локальній мережі пройдено 66 тестів. Покриття рядків і гілок трьох власних контрактів становить 100 %. Оракул використовує тестові бали.

| Контракт | Hardhat, chain ID 31337 |
|---|---|
| Identity | 0x5FbDB2315678afecb367f032d93F642f64180aa3 |
| Credentials | 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512 |
| Risk | 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0 |

Адреси наведені для чистого локального стенда. Розгортання в Sepolia та верифікацію ще не підтверджено.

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
- ml, oracle, web - наступні етапи. Поточна заглушка оракула у scripts/oracle.js.

Для відтворення діаграм виконайте java -jar plantuml.jar "docs/*.puml" із PlantUML 1.2025.4. Налаштування .env.example описують майбутні компоненти. Для ноутбука .env не потрібен.

