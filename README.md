# IsoArch AI · нативное приложение (Tauri + SigLIP)

Дополнительное задание к лабораторной по индексам (+3 балла). Нативное приложение
для **гостя**: без авторизации и без редактирования, две страницы — каталог изотопных сигнатур
(фильтры, картинки, пагинация, поиск по фото) и «Подробнее». Внизу панель навигации, как в SPA:
доступна только «Плитка», а «Лента», «Добавление» и «Вход» показаны серыми.

Tauri 2 · React 19 · Redux Toolkit · transformers.js (SigLIP) · FastAPI-бэкенд по IP в локальной сети.

- Бэкенд: [isoarch-service-backend](https://github.com/keyeyemay/isoarch-service-backend), ветка `ai-native-clip`
  (основа: `extra-indexes-pagination-redis-feed`).
- Основа фронтенда: [isoarch-service-frontend](https://github.com/keyeyemay/isoarch-service-frontend), ветка
  `extra-indexes-pagination-redis-feed`. Из неё убраны авторизация, создание, удаление, лента, кнопка лайка и PWA.

| Каталог + поиск по фото | Подробнее |
|---|---|
| ![](docs/screenshots/search.png) | ![](docs/screenshots/details.png) |

## Запуск

Сервер — ноутбук с веб-сервисом:

```bash
cd isoarch-service-backend && git switch ai-native-clip
docker compose up -d                           # PostgreSQL, Redis, MinIO (MinIO слушает 0.0.0.0:9000)
.venv/bin/python -m scripts.seed_clip_demo     # миграция 0003 + 15 услуг с description_en и фото
.venv/bin/python main.py                       # uvicorn на 0.0.0.0:8000
```

Приложение:

```bash
npm install
npm run fetch-model                  # SigLIP q8 (~200 МБ) → public/models, входит в сборку
npm run set-host -- 100.65.160.170   # IP сервера в локальной сети (ipconfig getifaddr en0)
npm run tauri dev                    # режим разработки
npm run tauri build                  # сборка: src-tauri/target/release/bundle/{macos,dmg}/
```

Для сборки нужен Rust (rustup). Собранный `IsoArch AI.app` / `.dmg` (~170 МБ) работает
без интернета, потому что модель и ONNX Runtime (WASM) лежат внутри бандла.

## Подключение по IP, а не localhost

Адрес задаётся в одном месте, `src/shared/config/target.ts`:

```ts
export const BACKEND_HOST = "100.65.160.170";
export const API_BASE_URL = `http://${BACKEND_HOST}:8000`;
export const MINIO_PUBLIC_ORIGIN = `http://${BACKEND_HOST}:9000`;
```

`npm run set-host -- <IP>` меняет IP в `target.ts`, в CSP (`src-tauri/tauri.conf.json`)
и в `capabilities/default.json`.

- **JSON API.** Запросы идут через `tauri-plugin-cors-fetch`. Он подменяет `window.fetch`,
  и запрос выполняет Rust (reqwest), а не WebView. axios настроен с
  `adapter: "fetch"` (`src/shared/api/index.ts`), подключение — в `src/shared/lib/tauriFetch.ts`.
- **Картинки.** `<img>` грузит их напрямую из MinIO по `http://IP:9000/...`. Бэкенд отдаёт
  `http://localhost:9000/...`, а `entities/isotopic-signature/lib/mediaUrl.ts` заменяет
  хост на IP из `target.ts`.
- **Бэкенд.** Слушает `0.0.0.0:8000` (`BIND_HOST`) и разрешает CORS для `tauri://localhost`.

Проверка: в логе uvicorn адрес клиента совпадает с IP из кода,
а не с `127.0.0.1`:

```
INFO:     100.65.160.170:52586 - "GET /services?page=1&limit=12 HTTP/1.1" 200 OK
```

## Порт приложения: tcpdump / Wireshark

Сервер слушает 8000, а приложение подключается с эфемерного (случайного) порта ОС.
Чтобы его найти, запустите захват и обновите каталог в приложении:

```bash
sudo tcpdump -i en0 -nn 'tcp port 8000 and tcp[tcpflags] & tcp-syn != 0'
# 100.65.160.170.52586 > 100.65.160.170.8000: Flags [S] ...  → порт приложения 52586
```

Если клиент и сервер на одной машине, захват делается на `lo0` вместо `en0`.
В Wireshark используйте фильтр `tcp.dstport == 8000 && tcp.flags.syn == 1`, колонка Src Port.
Ещё один способ — `lsof -nP -iTCP:8000`. Порт меняется при каждом новом соединении,
на диаграмме развёртывания указан замеренный.

## Фильтрация

| Где | Что |
|---|---|
| `src/features/c13-filter/ui/C13Filter.tsx` | поля: название, δ¹³C ≤ x, «только с описанием EN» |
| `src/entities/isotopic-signature/model/signaturesSlice.ts` → `filterQuery` | фильтр → `?c13_max=&filter=&with_en=` |
| бэкенд `repositories/isotopic_signatures.py` → `filtered_published` | `delta_c13 <= x` (индекс), `title ILIKE`, `description_en IS NOT NULL` |

Поиск по фото учитывает текущий фильтр: кандидаты берутся из
`GET /services/clip-candidates?c13_max=&filter=`.

## Поиск похожих по фото (SigLIP, transformers.js)

1. Таблица `isotopic_signatures` получила поле **`description_en VARCHAR(100)`**: краткое описание
   строго на английском, 50–100 символов (CHECK в БД и `^[ -~]+$` в API). Оно заполнено
   у 15 демо-услуг с разными фото, у 100 000 сгенерированных услуг поле `NULL`.
2. Пользователь загружает картинку. `features/image-search/model/imageSearchSlice.ts` → `searchByImage`:
   - берёт кандидатов `GET /services/clip-candidates` (только опубликованные с `description_en`);
   - вычисляет **эмбеддинги текстов только для тех услуг, которых ещё нет в Redux**
     (`imageSearch.textEmbeddings`, ключ — id, хранится и текст, чтобы при правке описания
     эмбеддинг пересчитался). Повторный поиск вычисляет 0 текстов, это видно в панели:
     «Эмбеддингов описаний в Redux: 15 (в этом поиске вычислено: 0)»;
   - вычисляет эмбеддинг картинки, сравнивает косинусным сходством и сортирует.
3. Модель `Xenova/siglip-base-patch16-224` (q8) работает в Web Worker
   (`features/image-search/worker/clip.worker.ts`), поэтому интерфейс не зависает. Первый
   поиск занимает ~6 с (загрузка модели), следующие — доли секунды.
4. Результат: карточки с «Сходство: 0.112», описанием EN, началом вектора и кнопкой «Подробнее».

### Подбор порога и TopK

Значения в `src/features/image-search/config.ts`: **порог 0.05, TopK 3**. Ползунки в панели
позволяют менять их в диапазонах 0.05–0.9 и 1–15.

SigLIP обучен с сигмоидной функцией потерь, поэтому косинусное сходство «картинка ↔ текст»
у него маленькое: даже верные пары редко дают больше 0.13. Пороги вроде 0.3, типичные для CLIP,
здесь ничего не найдут. Порог подобран замером (`npm run calibrate`, вывод в `docs/calibration.txt`):
10 тестовых фото из `docs/search_examples` (не те, что в карточках) × 15 описаний.

| | min | max | среднее |
|---|---|---|---|
| подходящие пары | 0.000 | 0.131 | 0.066 |
| неподходящие пары | −0.132 | 0.089 | −0.036 |

| порог | TopK | найдено | верных | точность | полнота |
|---|---|---|---|---|---|
| **0.05** | **3** | 13 | 9 | 0.69 | **0.75** |
| 0.07 | 3 | 6 | 5 | 0.83 | 0.42 |
| 0.09 | 3 | 5 | 5 | 1.00 | 0.42 |
| 0.10 | 3 | 2 | 2 | 1.00 | 0.17 |

- **Порог 0.05** (минимум допустимого диапазона) пропускает 75 % подходящих пар и только 3 %
  неподходящих. При пороге выше полнота падает вдвое: при 0.07 находится меньше половины верных.
- **TopK 3**: у каждого тестового фото 1–2 верные карточки. При TopK 4–5 результаты
  не меняются, потому что лишнее и так отсекает порог. 3 — запас на одну «соседнюю» тему
  (например, фото сушёной рыбы → «рыба» и «лещ»), при этом выдача не превращается в весь список.
- Фото тюленей (подходящей карточки нет) ни с одним описанием не набирает больше 0.016,
  то есть порог 0.05 корректно возвращает пустой результат.

Описания написаны в «визуальном» стиле («A photo of cattle grazing…; Bronze Age herders ate beef»):
SigLIP сравнивает то, что *видно* на фото. Первая версия описаний, только про рацион, давала полноту 0.67.

## Диаграммы

- `docs/diagrams/er_diagram.png`: ER-диаграмма из РПЗ, в `isotopic_signatures` добавлена строка `description_en VARCHAR(100)`.
- `docs/diagrams/deployment_diagram.{svg,png}`: диаграмма развёртывания из ЛР7, в которую добавлен компонент
  «IsoArch AI (Tauri)» с портом, найденным при проверке (TCP :53031), и его связи с WEB API и S3 API.
  IP ноутбука — текущий адрес в локальной сети (`100.65.160.170`), тот же, что в `src/shared/config/target.ts`.

## Структура (FSD)

```
src/app/                    HashRouter, store (signatures + imageSearch)
src/pages/tiles             каталог: фильтры, пагинация, поиск по фото
src/pages/details           «Подробнее»
src/widgets/tab-bar         нижняя панель: активна только «Плитка»
src/features/c13-filter     фильтры
src/features/image-search   worker SigLIP, slice с кешем эмбеддингов, панель
src/entities/isotopic-signature   slice каталога, карточка, URL медиа
src/shared/config/target.ts IP сервера
src-tauri/                  Rust: tauri-plugin-cors-fetch, CSP, capabilities
```
