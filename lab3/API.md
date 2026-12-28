# API локального стенда
База http://127.0.0.1:8794. POST, Content-Type application/json. Без параметрів передайте {}.
Успіх 200 і JSON. Помилка 400 з полем error. Хеші та DID мають формат 0x і 64 шістнадцяткових символи.
Адреси гаманців мають 20 байтів. Жоден маршрут не приймає приватного ключа.

| Шлях | Поля запиту | Результат |
|---|---|---|
| /config | - | chain, identity, credentials, risk, abi, riskAbi, oracle, guardians, service, tx, version, limit |
| /fund | address | ok, лише тестове поповнення порожньої адреси Hardhat |
| /issue | id | tx видачі бібліотечного посвідчення на добу, демонстраційний видавець |
| /challenge | id | request і message для підпису personal_sign, 90 с |
| /login | request, signature, x | score 0..100, p, confidence, factors, request, tx, step, inputHash. Для вже обробленого запиту duplicate і tx |
| /audit | - | масив подій з tx, block, request, score, model, inputHash, step |
| /packet | request | пакет із request і x |
| /verify | request, content | match і model. content є рядком із точними байтами UTF-8 JSON |
| /receipt | tx | tx, block, status, gas, contract |

Масив x містить 31 число від 0 до 8 у порядку names з ml/network.json.
Підписуйте отриманий message без змін. Приклад клієнта в app.js, автоматичні запити у test.js.
Тільки для локального стенда із синтетичними даними. Огляд подій відкритий. Видача VC і доступ до пакетів не мають виробничої авторизації.
