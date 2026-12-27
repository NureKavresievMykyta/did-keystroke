# Децентралізована ідентичність із поведінковою біометрією

ЛР 1 з чотирьох. Поточний результат - проєкт системи, діаграми та виконаний [ноутбук](notebooks/CMU_EDA.ipynb). Контракти, оракул і вебінтерфейс заплановано на наступні роботи.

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
- contracts, tests - заплановані контракти та перевірки.
- ml, oracle, web - заплановані моделі, оракул та інтерфейс.

Для відтворення діаграм виконайте java -jar plantuml.jar "docs/*.puml" із PlantUML 1.2025.4. Налаштування .env.example описують майбутні компоненти. Для ноутбука .env не потрібен.
