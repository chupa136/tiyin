# Проверка перевода: кыргызча (и English)

Сгенерировано из `src/i18n/*.ts` командой `npx tsx scripts/translation-table.ts > docs/translation-ky.md`.
Править перевод — в `src/i18n/ky.ts` (или скажите Claude, что заменить), потом пересоздать таблицу.

- **⚠️** — места, в которых Claude не уверен: проверить в первую очередь.
- **ƒ** — текст с подстановкой (число, имя, сумма); показан пример.
- Строки iPhone-инструкции на кыргызском называют кнопки iOS по-русски: кыргызского интерфейса у iPhone нет.
- Суммы: «сом» в русском и кыргызском, «som» в английском (src/lib/money.ts).

| Ключ | Русский | Кыргызча | English | Заметка |
|---|---|---|---|---|
| `lang` | ru | ky | en |  |
| `common.save` | Сохранить | Сактоо | Save |  |
| `common.cancel` | Отмена | Жокко чыгаруу | Cancel |  |
| `common.ok` | ОК | Макул | OK |  |
| `common.delete` | Удалить | Өчүрүү | Delete |  |
| `common.restore` | Восстановить | Калыбына келтирүү | Restore |  |
| `common.edit` | Изменить | Өзгөртүү | Edit |  |
| `common.back` | Назад | Артка | Back |  |
| `common.loading` | Загрузка… | Жүктөлүүдө… | Loading… |  |
| `common.yes` | Да | Ооба | Yes |  |
| `common.no` | Нет | Жок | No |  |
| `common.all` | Все | Баары | All |  |
| `common.total` | Итого | Жыйынтык | Total |  |
| `common.error` | Что-то пошло не так. Попробуйте ещё раз. | Бир нерсе туура эмес болду. Кайра аракет кылыңыз. | Something went wrong. Please try again. |  |
| `common.networkError` | Нет связи с сервером. Проверьте интернет. | Сервер менен байланыш жок. Интернетти текшериңиз. | No connection to the server. Check your internet. |  |
| `common.forbidden` | Нет доступа | Кирүүгө уруксат жок | No access |  |
| `common.notFound` | Не найдено | Табылган жок | Not found |  |
| `common.notFoundText` | Такой страницы нет или у вас нет к ней доступа. | Мындай бет жок же сизге уруксат жок. | This page doesn't exist or you don't have access to it. |  |
| `common.toHome` | На главную | Башкы бетке | Go to home |  |
| `common.today` | Сегодня | Бүгүн | Today |  |
| `common.yesterday` | Вчера | Кечээ | Yesterday |  |
| `common.prevDay` | Предыдущий день | Мурунку күн | Previous day |  |
| `common.nextDay` | Следующий день | Кийинки күн | Next day |  |
| `common.copied` | Скопировано | Көчүрүлдү | Copied |  |
| `roles.OWNER` | Владелец | Ээси | Owner |  |
| `roles.MANAGER` | Управляющий | Башкаруучу | Manager | ⚠️ «Управляющий» → «Башкаруучу» |
| `roles.MASTER` | Мастер | Мастер | Barber |  |
| `roles.ADMIN` | Админ | Админ | Admin |  |
| `jobTitles.barber` | Барбер | Барбер | Barber |  |
| `jobTitles.hairdresser` | Парикмахер | Чач тарачы | Hairdresser |  |
| `jobTitles.nails` | Мастер маникюра | Маникюр чебери | Nail artist |  |
| `jobTitles.brows` | Бровист | Каш чебери | Brow artist |  |
| `jobTitles.cosmetologist` | Косметолог | Косметолог | Cosmetologist |  |
| `paymentTypes.QR` | QR | QR | QR |  |
| `paymentTypes.CASH` | Наличные | Накталай | Cash |  |
| `paymentTypes.CARD` | Карта | Карта | Card |  |
| `currencies.KGS` | Сом | Сом | Som |  |
| `currencies.USD` | Доллар | Доллар | Dollar |  |
| `currencies.EUR` | Евро | Евро | Euro |  |
| `currencies.RUB` | Рубль | Рубль | Ruble |  |
| `currencies.KZT` | Тенге | Теңге | Tenge |  |
| `currencies.CNY` | Юань | Юань | Yuan |  |
| `currencies.UZS` | Сум | Сум | Sum |  |
| `currencies.TRY` | Лира | Лира | Lira |  |
| `currency.other` | Другая… | Башка… | Other… |  |
| `currency.codePlaceholder` | Код, напр. GEL | Коду, мисалы GEL | Code, e.g. GEL |  |
| `currency.codeHint` | Код валюты — 3 латинские буквы | Валютанын коду — 3 латын тамгасы | Currency code — 3 Latin letters |  |
| `currency.invalid` | Введите код валюты из 3 латинских букв, например GEL | Валютанын 3 латын тамгадан турган кодун жазыңыз, мисалы GEL | Enter a 3-letter currency code, e.g. GEL |  |
| `nav.newReport` | Новый | Жаңы | New |  |
| `nav.myReports` | Мои | Меники | Mine | ⚠️ Подпись в нижнем меню, должна быть короткой |
| `nav.myStats` | Итоги | Жыйынтык | Totals |  |
| `nav.today` | Сегодня | Бүгүн | Today |  |
| `nav.reports` | Отчёты | Отчёттор | Reports |  |
| `nav.team` | Команда | Команда | Team |  |
| `nav.settings` | Ещё | Дагы | More | ⚠️ «Ещё» → «Дагы» — понятно ли в меню? |
| `nav.quick` | Быстрые | Тез | Quick | ⚠️ «Быстрые» → «Тез» — понятно ли? |
| `nav.payroll` | Зарплата | Айлык | Pay |  |
| `login.title` | Вход | Кирүү | Sign in |  |
| `login.login` | Логин | Логин | Login |  |
| `login.password` | Пароль | Сырсөз | Password |  |
| `login.submit` | Войти | Кирүү | Sign in |  |
| `login.invalid` | Неверный логин или пароль | Логин же сырсөз туура эмес | Wrong login or password |  |
| `login.locked` | ƒ Слишком много попыток. Попробуйте через 5 мин. | ƒ Аракет өтө көп болду. 5 мүнөттөн кийин кайталаңыз. | ƒ Too many attempts. Try again in 5 min. |  |
| `login.blocked` | Аккаунт заблокирован. Обратитесь к владельцу или администратору. | Аккаунт бөгөттөлгөн. Ээсине же администраторго кайрылыңыз. | Account is blocked. Contact the owner or the administrator. |  |
| `password.show` | Показать пароль (пока нажато) | Сырсөздү көрсөтүү (басып турганда) | Show password (while pressed) |  |
| `password.mustChangeShort` | Придумайте свой пароль — временный больше не понадобится. | Өз сырсөзүңүздү ойлоп табыңыз — убактылуу сырсөз мындан ары керек эмес. | Choose your own password — the temporary one won't be needed anymore. |  |
| `password.changeTitle` | Смена пароля | Сырсөздү өзгөртүү | Change password |  |
| `password.mustChange` | Вам выдали временный пароль. Придумайте свой. | Сизге убактылуу сырсөз берилди. Өзүңүздүкүн ойлоп табыңыз. | You were given a temporary password. Choose your own. |  |
| `password.current` | Текущий пароль | Азыркы сырсөз | Current password |  |
| `password.new` | Новый пароль | Жаңы сырсөз | New password |  |
| `password.repeat` | Повторите новый пароль | Жаңы сырсөздү кайталаңыз | Repeat new password |  |
| `password.tooShort` | ƒ Минимум 5 символов | ƒ Кеминде 5 белги | ƒ At least 5 characters |  |
| `password.mismatch` | Пароли не совпадают | Сырсөздөр дал келбейт | Passwords don't match |  |
| `password.wrongCurrent` | Текущий пароль неверный | Азыркы сырсөз туура эмес | Current password is wrong |  |
| `password.sameAsOld` | Новый пароль должен отличаться от временного | Жаңы сырсөз убактылуу сырсөздөн башка болушу керек | The new password must differ from the temporary one |  |
| `password.changed` | Пароль изменён | Сырсөз өзгөртүлдү | Password changed |  |
| `org.switchTitle` | Точка | Филиал | Location | ⚠️ «Точка» переведена как «Филиал». Может, лучше «Түйүн» или оставить «Точка»? |
| `org.pickTitle` | Выберите точку | Филиалды тандаңыз | Choose a location |  |
| `org.pickHint` | Где вы сегодня работаете? Отчёты пойдут в эту точку. Поменять можно в любой момент — название точки сверху. | Бүгүн кайсы филиалда иштейсиз? Отчёттор ушул филиалга кетет. Каалаган убакта жогору жактагы филиалдын аталышынан алмаштырсаңыз болот. | Where are you working today? Reports will go to this location. You can change it any time — tap the location name at the top. |  |
| `org.pickLast` | последняя | акыркы | last used |  |
| `org.noAccessTitle` | Нет доступа к точкам | Филиалдарга кирүү жок | No access to locations |  |
| `org.noAccessText` | Вы не состоите ни в одной точке. Если вас пригласили — приглашение появится ниже. | Сиз бир да филиалда иштебейсиз. Эгер сизди чакырышса, чакыруу төмөндө чыгат. | You are not a member of any location. If you were invited, the invitation will appear below. |  |
| `org.allOrgs` | Все точки | Бардык филиалдар | All locations |  |
| `report.newTitle` | Новый отчёт | Жаңы отчёт | New report |  |
| `report.amount` | Сумма | Сумма | Amount |  |
| `report.amountPlaceholder` | 0 | 0 | 0 |  |
| `report.currency` | Валюта | Валюта | Currency |  |
| `report.paymentType` | Тип оплаты | Төлөм түрү | Payment type |  |
| `report.comment` | Комментарий | Комментарий | Comment |  |
| `report.commentPlaceholder` | Необязательно | Милдеттүү эмес | Optional |  |
| `report.master` | Сотрудник | Кызматкер | Employee |  |
| `report.myselfName` | ƒ Азамат (я) | ƒ Азамат (мен) | ƒ Азамат (me) |  |
| `report.submit` | Сохранить | Сактоо | Save |  |
| `report.saved` | Отчёт сохранён | Отчёт сакталды | Report saved |  |
| `report.invalidAmount` | Введите сумму больше нуля, например 500 или 500.50 | Нөлдөн чоң сумма жазыңыз, мисалы 500 же 500.50 | Enter an amount greater than zero, e.g. 500 or 500.50 |  |
| `report.confirmLarge` | ƒ Точно 500 сом? Проверьте, нет ли лишнего нуля. | ƒ Чын эле 500 сом? Ашыкча нөл жокпу, текшериңиз. | ƒ Really 500 сом? Check for an extra zero. |  |
| `report.todayTotal` | Сегодня | Бүгүн | Today |  |
| `report.noReports` | Отчётов нет | Отчёттор жок | No reports |  |
| `report.count` | ƒ 5 оплат | ƒ 5 төлөм | ƒ 5 payments |  |
| `report.edited` | изменено | өзгөртүлгөн | edited |  |
| `report.deleted` | удалено | өчүрүлгөн | deleted |  |
| `report.duplicate` | возможный дубль | кайталанышы мүмкүн | possible duplicate |  |
| `report.late` | отправлен позже | кечигип жөнөтүлгөн | sent late |  |
| `report.addedBy` | ƒ добавил(а) Азамат | ƒ Азамат кошкон | ƒ added by Азамат |  |
| `report.notDuplicate` | Не дубль | Кайталоо эмес | Not a duplicate |  |
| `report.editTitle` | Отчёт | Отчёт | Report |  |
| `report.confirmDelete` | Удалить отчёт? Он пропадёт из итогов, но останется в истории. | Отчётту өчүрөсүзбү? Ал жыйынтыктан чыгат, бирок тарыхта калат. | Delete the report? It will disappear from totals but stay in history. |  |
| `report.cannotEdit` | Этот отчёт уже нельзя изменить | Бул отчётту мындан ары өзгөртүүгө болбойт | This report can no longer be changed |  |
| `report.history` | История изменений | Өзгөртүүлөр тарыхы | Change history |  |
| `report.historyEmpty` | Изменений не было | Өзгөртүүлөр болгон эмес | No changes |  |
| `report.revisionAction.EDITED` | изменён | өзгөртүлдү | edited |  |
| `report.revisionAction.DELETED` | удалён | өчүрүлдү | deleted |  |
| `report.revisionAction.RESTORED` | восстановлен | калыбына келтирилди | restored |  |
| `report.versionWas` | ƒ Версия 5 — было: | ƒ 5-версия — мурда: | ƒ Version 5 — was: |  |
| `report.createdAt` | Создан | Түзүлгөн | Created |  |
| `report.receivedAt` | Получен сервером | Сервер алган | Received by server |  |
| `report.organization` | Точка | Филиал | Location |  |
| `report.filterMaster` | Сотрудник | Кызматкер | Employee |  |
| `report.filterType` | Тип | Түрү | Type |  |
| `photo.title` | Фото чека | Чектин сүрөтү | Receipt photo |  |
| `photo.qrHint` | Для QR приложите фото чека | QR үчүн чектин сүрөтүн тиркеңиз | For QR, attach a photo of the receipt |  |
| `photo.camera` | Камера | Камера | Camera |  |
| `photo.gallery` | Галерея | Галерея | Gallery |  |
| `photo.remove` | Убрать | Алып салуу | Remove |  |
| `photo.processing` | Сжимаю фото… | Сүрөт кичирейтилүүдө… | Compressing photo… |  |
| `photo.failed` | Не удалось обработать фото. Попробуйте другое. | Сүрөттү иштетүү мүмкүн болбоду. Башкасын тандаңыз. | Could not process the photo. Try another one. |  |
| `photo.noPhotoConfirm` | Сохранить без фото чека? | Чектин сүрөтүсүз сактайсызбы? | Save without a receipt photo? |  |
| `photo.uploading` | Загружаю фото… | Сүрөт жүктөлүүдө… | Uploading photo… |  |
| `photo.uploadFailed` | Отчёт сохранён, но фото не загрузилось. Добавьте его в карточке отчёта. | Отчёт сакталды, бирок сүрөт жүктөлгөн жок. Аны отчёттун бетинен кошуңуз. | Report saved, but the photo didn't upload. Add it on the report page. |  |
| `photo.openReport` | Открыть отчёт | Отчётту ачуу | Open report |  |
| `photo.add` | Добавить фото | Сүрөт кошуу | Add photo |  |
| `photo.replace` | Заменить фото | Сүрөттү алмаштыруу | Replace photo |  |
| `photo.uploaded` | Фото загружено | Сүрөт жүктөлдү | Photo uploaded |  |
| `photo.expired` | Фото удалено по сроку хранения | Сүрөт сактоо мөөнөтү бүткөндүктөн өчүрүлдү | Photo deleted after the storage period |  |
| `photo.alt` | Фото чека | Чектин сүрөтү | Receipt photo |  |
| `photo.badge` | фото | сүрөт | photo |  |
| `photo.sizeKb` | ƒ 5 КБ | ƒ 5 КБ | ƒ 5 KB |  |
| `outbox.waiting` | ƒ 5 отчётов ждут отправки | ƒ 5 отчёт жөнөтүүнү күтүүдө | ƒ 5 reports are waiting to be sent |  |
| `outbox.sendNow` | Отправить | Жөнөтүү | Send |  |
| `outbox.sending` | Отправляем… | Жөнөтүлүүдө… | Sending… |  |
| `outbox.offline` | Нет интернета — отчёты сохраняются на телефоне | Интернет жок — отчёттор телефондо сакталат | No internet — reports are saved on the phone |  |
| `outbox.rejected` | ƒ Не принято сервером: 5 | ƒ Сервер кабыл алган жок: 5 | ƒ Rejected by server: 5 |  |
| `outbox.onPhone` | На телефоне | Телефондо | On phone |  |
| `outbox.rejectedBadge` | Не принят | Кабыл алынган жок | Rejected |  |
| `outbox.discard` | Удалить с телефона | Телефондон өчүрүү | Delete from phone |  |
| `outbox.discardConfirm` | Удалить этот отчёт с телефона? На сервер он не попадёт. | Бул отчётту телефондон өчүрөсүзбү? Ал серверге жетпейт. | Delete this report from the phone? It will not reach the server. |  |
| `outbox.title` | Ещё не отправлены | Азырынча жөнөтүлө элек | Not sent yet |  |
| `outbox.details` | Подробнее | Толугураак | Details |  |
| `outbox.hide` | Скрыть | Жашыруу | Hide |  |
| `outbox.createdAt` | Создан на телефоне | Телефондо түзүлгөн | Created on phone |  |
| `outbox.master` | Сотрудник | Кызматкер | Employee |  |
| `outbox.comment` | Комментарий | Комментарий | Comment |  |
| `outbox.noPhoto` | Без фото | Сүрөтсүз | No photo |  |
| `outbox.savedOffline` | Сохранено на телефоне — отправится, когда появится интернет | Телефондо сакталды — интернет пайда болгондо жөнөтүлөт | Saved on the phone — will be sent when the internet is back |  |
| `outbox.logoutPending` | ƒ На телефоне 5 неотправленных отчётов. Они останутся здесь и уйдут, когда вы снова войдёте. Выйти? | ƒ Телефондо 5 жөнөтүлө элек отчёт бар. Алар ушул жерде калат жана кайра киргенде жөнөтүлөт. Чыгасызбы? | ƒ There are 5 unsent reports on this phone. They will stay here and be sent when you sign in again. Sign out? |  |
| `install.title` | Установить на телефон | Телефонго орнотуу | Install on phone |  |
| `install.intro` | Приложение можно поставить на экран «Домой» — откроется как обычное, без адресной строки, и будет работать без интернета. | Колдонмону «Үй» экранына коюуга болот — ал дарек тилкесиз кадимки колдонмодой ачылат жана интернетсиз иштейт. | You can put the app on the Home Screen — it opens like a normal app, without the address bar, and works offline. |  |
| `install.iphoneTitle` | iPhone (Safari) | iPhone (Safari) | iPhone (Safari) |  |
| `install.iphoneSteps` | 1) Откройте сайт в Safari (в других браузерах на iPhone установить нельзя).<br>2) Нажмите кнопку «⋯» (три точки/полоски) внизу экрана. На старых iPhone этого шага нет — сразу видна кнопка «Поделиться».<br>3) Нажмите «Поделиться» — квадрат со стрелкой вверх.<br>4) Нажмите «Показать больше» (View More), чтобы открыть весь список.<br>5) Выберите «На экран «Домой»» (Add to Home Screen).<br>6) Нажмите «Добавить». Значок появится на экране. | 1) Сайтты Safari'де ачыңыз (iPhone'догу башка браузерлерде орнотууга болбойт).<br>2) Төмөндөгү «⋯» баскычын басыңыз (үч чекит/сызык). Эски iPhone'до бул кадам жок — «Поделиться» баскычы дароо көрүнөт.<br>3) «Поделиться» баскычын басыңыз — жогору караган жебеси бар төрт бурчтук.<br>4) Толук тизмени ачуу үчүн «Показать больше» (View More) дегенди басыңыз.<br>5) «На экран «Домой»» (Add to Home Screen) дегенди тандаңыз.<br>6) «Добавить» баскычын басыңыз. Белги экранда пайда болот. | 1) Open the site in Safari (other browsers on iPhone can't install it).<br>2) Tap the “⋯” button (three dots/lines) at the bottom. Older iPhones skip this step — the Share button is right there.<br>3) Tap Share — the square with an up arrow.<br>4) Tap “View More” to open the full list.<br>5) Choose “Add to Home Screen”.<br>6) Tap “Add”. The icon appears on the screen. |  |
| `install.androidTitle` | Android (Chrome) | Android (Chrome) | Android (Chrome) |  |
| `install.androidSteps` | 1) Откройте сайт в Chrome.<br>2) Нажмите ⋮ справа вверху.<br>3) Выберите «Установить приложение» или «Добавить на главный экран». | 1) Сайтты Chrome'до ачыңыз.<br>2) Жогорку оң бурчтагы ⋮ басыңыз.<br>3) «Колдонмону орнотуу» же «Башкы экранга кошуу» дегенди тандаңыз. | 1) Open the site in Chrome.<br>2) Tap ⋮ in the top right corner.<br>3) Choose “Install app” or “Add to Home screen”. |  |
| `install.installed` | Приложение уже установлено и открыто с экрана «Домой». | Колдонмо орнотулган жана «Үй» экранынан ачылган. | The app is already installed and opened from the Home Screen. |  |
| `period.choose` | Выбрать период | Мезгилди тандоо | Choose period |  |
| `period.today` | Сегодня | Бүгүн | Today |  |
| `period.yesterday` | Вчера | Кечээ | Yesterday |  |
| `period.lastDays` | ƒ 5 дней | ƒ 5 күн | ƒ 5 days |  |
| `period.lastDaysLong` | ƒ Последние 5 дней | ƒ Акыркы 5 күн | ƒ Last 5 days |  |
| `period.custom` | Свои даты | Өз даталарым | Custom dates |  |
| `period.from` | С | Баштап | From |  |
| `period.to` | По | Чейин | To |  |
| `period.apply` | Показать | Көрсөтүү | Show |  |
| `period.showMore` | Показать ещё | Дагы көрсөтүү | Show more |  |
| `period.byDays` | По дням | Күндөр боюнча | By day |  |
| `period.byMonths` | По месяцам | Айлар боюнча | By month |  |
| `period.showingOnly` | Показаны только: | Көрсөтүлгөнү гана: | Showing only: |  |
| `period.showAll` | Показать все | Баарын көрсөтүү | Show all |  |
| `period.flags.duplicates` | возможные дубли | кайталанышы мүмкүн | possible duplicates |  |
| `period.flags.late` | отправленные позже | кечигип жөнөтүлгөн | sent late |  |
| `period.flags.deleted` | удалённые | өчүрүлгөн | deleted |  |
| `stats.title` | Итоги | Жыйынтык | Totals |  |
| `stats.master` | Сотрудник | Кызматкер | Employee |  |
| `stats.count` | Оплат | Төлөм | Payments |  |
| `stats.qr` | QR | QR | QR |  |
| `stats.cash` | Нал. | Накт. | Cash |  |
| `stats.total` | Всего | Баары | Total |  |
| `stats.orgTotal` | Итого по точке | Филиал боюнча жыйынтык | Location total |  |
| `stats.allOrgsTotal` | Итого по всем точкам | Бардык филиалдар боюнча жыйынтык | Total for all locations |  |
| `stats.deletedNote` | ƒ Удалённых отчётов: 5 (не входят в итоги) | ƒ Өчүрүлгөн отчёттор: 5 (жыйынтыкка кирбейт) | ƒ Deleted reports: 5 (not in totals) |  |
| `stats.duplicatesNote` | ƒ Возможных дублей: 5 | ƒ Кайталанышы мүмкүн: 5 | ƒ Possible duplicates: 5 |  |
| `stats.lateNote` | ƒ Отправлено позже: 5 | ƒ Кечигип жөнөтүлгөн: 5 | ƒ Sent late: 5 |  |
| `stats.myTitle` | Мои итоги | Менин жыйынтыгым | My totals |  |
| `team.tempPassword` | Временный пароль | Убактылуу сырсөз | Temporary password |  |
| `team.jobTitle` | Должность (необязательно) | Кызматы (милдеттүү эмес) | Job title (optional) |  |
| `team.jobTitleHint` | Как подписывать человека. Пусто — «Мастер» или «Управляющий». Что он может — зависит от роли. | Кишини кантип атоо керек. Бош болсо — «Мастер» же «Башкаруучу». Эмне кыла алары ролго жараша. | How to label this person. Empty — “Barber” or “Manager”. What they can do depends on the role. |  |
| `team.jobTitleEdit` | Должность | Кызматы | Job title |  |
| `team.jobTitleDialog` | ƒ Должность: Азамат | ƒ Кызматы: Азамат | ƒ Job title: Азамат |  |
| `team.jobTitleSave` | Сохранить | Сактоо | Save |  |
| `team.canDo` | Роль (что может) | Ролу (эмне кыла алат) | Role (what they can do) |  |
| `team.tempPasswordHint` | Необязательно: пусто — приложение придумает само. Не короче 6 символов. При первом входе человек сменит его на свой. | Милдеттүү эмес: бош калса, колдонмо өзү ойлоп табат. Кеминде 6 белги. Биринчи киргенде киши аны өзүнүкүнө алмаштырат. | Optional: leave empty and the app will make one up. At least 6 characters. On first sign-in the person changes it to their own. |  |
| `team.resetPrompt` | ƒ Новый временный пароль для Азамат (не короче 6 символов). Оставьте пустым — приложение придумает само. Старый пароль перестанет работать. | ƒ Азамат үчүн жаңы убактылуу сырсөз (кеминде 6 белги). Бош калтырсаңыз, колдонмо өзү ойлоп табат. Эски сырсөз иштебей калат. | ƒ New temporary password for Азамат (at least 6 characters). Leave empty and the app will make one up. The old password will stop working. |  |
| `team.title` | Команда | Команда | Team |  |
| `team.addTitle` | Новый сотрудник | Жаңы кызматкер | New employee |  |
| `team.name` | Имя | Аты | Name |  |
| `team.login` | Логин | Логин | Login |  |
| `team.loginHint` | Латиница, цифры, _ и точка, 3–32 символа | Латын тамгалары, сандар, _ жана чекит, 3–32 белги | Latin letters, digits, _ and dot, 3–32 characters |  |
| `team.role` | Роль | Ролу | Role |  |
| `team.create` | Создать | Түзүү | Create |  |
| `team.created` | Сотрудник создан. Передайте ему логин и пароль: | Кызматкер түзүлдү. Ага логин жана сырсөздү бериңиз: | Employee created. Give them the login and password: |  |
| `team.passwordOnce` | Пароль показывается только один раз. | Сырсөз бир гана жолу көрсөтүлөт. | The password is shown only once. |  |
| `team.resetPassword` | Сбросить пароль | Сырсөздү жаңыртуу | Reset password |  |
| `team.confirmReset` | ƒ Сбросить пароль для Азамат? Старый перестанет работать. | ƒ Азамат үчүн сырсөздү жаңыртасызбы? Эскиси иштебей калат. | ƒ Reset the password for Азамат? The old one will stop working. |  |
| `team.newPassword` | Новый пароль: | Жаңы сырсөз: | New password: |  |
| `team.resetOtherBusiness` | Этот человек работает ещё в другой компании — сбросить ему пароль нельзя. Можно только убрать из точки. | Бул киши башка компанияда да иштейт — анын сырсөзүн жаңыртууга болбойт. Филиалдан гана чыгарууга болот. | This person also works at another company — you can't reset their password. You can only remove them from the location. |  |
| `team.sharedEmployee` | работает и в другой компании | башка компанияда да иштейт | also works at another company |  |
| `team.deactivate` | Убрать из точки | Филиалдан чыгаруу | Remove from location |  |
| `team.confirmDeactivate` | ƒ Убрать Азамат из точки? История отчётов сохранится. | ƒ Азамат: филиалдан чыгарасызбы? Отчёттордун тарыхы сакталат. | ƒ Remove Азамат from the location? Report history will be kept. | ⚠️ Имя без падежного окончания: «Азамат: филиалдан чыгарасызбы?» |
| `team.inactive` | не работает | иштебейт | not working |  |
| `team.loginTaken` | Такой логин уже занят. Если человек уже есть в системе — пригласите его. | Бул логин бош эмес. Эгер кишинин аккаунту бар болсо — аны чакырыңыз. | This login is taken. If the person already has an account, invite them. |  |
| `team.invalidLogin` | Логин: латиница в нижнем регистре, цифры, _ и точка, 3–32 символа | Логин: кичине латын тамгалары, сандар, _ жана чекит, 3–32 белги | Login: lowercase Latin letters, digits, _ and dot, 3–32 characters |  |
| `team.invalidName` | Введите имя | Атын жазыңыз | Enter a name |  |
| `team.inviteTitle` | Пригласить по логину | Логин боюнча чакыруу | Invite by login |  |
| `team.inviteHint` | Для человека, у которого уже есть аккаунт. Он должен принять приглашение. | Аккаунту бар киши үчүн. Ал чакырууну кабыл алышы керек. | For someone who already has an account. They must accept the invitation. |  |
| `team.invite` | Пригласить | Чакыруу | Invite |  |
| `team.invited` | Приглашение отправлено | Чакыруу жөнөтүлдү | Invitation sent |  |
| `team.userNotFound` | Пользователь с таким логином не найден | Мындай логини бар колдонуучу табылган жок | No user with this login |  |
| `team.alreadyMember` | Этот человек уже работает в точке | Бул киши филиалда иштеп жатат | This person already works at the location |  |
| `team.alreadyInvited` | Приглашение уже отправлено | Чакыруу мурунтан жөнөтүлгөн | Invitation already sent |  |
| `team.pendingInvites` | Ожидают ответа | Жооп күтүүдө | Waiting for reply |  |
| `team.cancelInvite` | Отозвать | Кайтарып алуу | Withdraw |  |
| `team.you` | я | мен | me |  |
| `team.roleConfirmTitle` | Сменить роль? | Ролду өзгөртөсүзбү? | Change role? |  |
| `team.roleConfirm` | ƒ Азамат: «Тимур» → «Управляющий». | ƒ Азамат: «Тимур» → «Управляющий». | ƒ Азамат: “Тимур” → “Управляющий”. |  |
| `team.roleConfirmYes` | ƒ Да, сделать: мастер | ƒ Ооба, мастер кылуу | ƒ Yes, make мастер |  |
| `team.roleManagerMeans` | Управляющий видит все отчёты и итоги точки, может править и удалять отчёты мастеров, добавлять мастеров и сбрасывать им пароли. | Башкаруучу филиалдын бардык отчётторун жана жыйынтыгын көрөт, мастерлердин отчётторун өзгөртүп, өчүрө алат, мастер кошуп, алардын сырсөзүн жаңырта алат. | A manager sees all reports and totals of the location, can edit and delete barbers' reports, add barbers and reset their passwords. |  |
| `team.roleMasterMeans` | Мастер будет видеть только свои отчёты и итоги. Доступ к команде и чужим отчётам пропадёт. | Мастер өзүнүн отчётторун жана жыйынтыгын гана көрөт. Командага жана башкалардын отчётторуна кирүү жабылат. | A barber sees only their own reports and totals. Access to the team and others' reports will be removed. |  |
| `invitations.title` | Приглашения | Чакыруулар | Invitations |  |
| `invitations.text` | ƒ Тимур приглашает вас в «Центр» (Мастер) | ƒ Тимур сизди «Центр» филиалына чакырат (Мастер) | ƒ Тимур invites you to “Центр” (Мастер) |  |
| `invitations.accept` | Принять | Кабыл алуу | Accept |  |
| `invitations.decline` | Отклонить | Баш тартуу | Decline |  |
| `invitations.notifyTitle` | Приглашение в точку | Филиалга чакыруу | Invitation to a location |  |
| `settings.title` | Ещё | Дагы | More |  |
| `settings.account` | Аккаунт | Аккаунт | Account |  |
| `settings.changePassword` | Сменить пароль | Сырсөздү өзгөртүү | Change password |  |
| `settings.logout` | Выйти | Чыгуу | Sign out |  |
| `settings.invitations` | Приглашения | Чакыруулар | Invitations |  |
| `settings.services` | Быстрые кнопки | Тез баскычтар | Quick buttons |  |
| `settings.payroll` | Зарплата | Айлык | Payroll |  |
| `settings.notifications` | Уведомления | Билдирүүлөр | Notifications |  |
| `settings.rarely` | Нужно редко | Сейрек керек | Rarely needed |  |
| `settings.myPay` | Мои деньги | Менин акчам | My money |  |
| `settings.myPayouts` | Мои выплаты | Менин төлөмдөрүм | My payouts |  |
| `settings.team` | Команда | Команда | Team |  |
| `settings.feedback` | Жалобы и предложения | Даттануулар жана сунуштар | Complaints and suggestions |  |
| `settings.language` | Язык | Тил | Language |  |
| `payroll.title` | Зарплата | Айлык | Payroll | ⚠️ «Зарплата» → «Айлык» (исправил пользователь 2026-11-18) |
| `payroll.hint` | Ставки видите только вы (владелец). Сотрудники видят только свой заработок, выплаты и остаток — если вы не выключили. | Ставкаларды сиз гана (ээси) көрөсүз. Кызматкерлер өз табышын, төлөмдөрүн жана калдыгын гана көрөт — эгер сиз өчүрбөсөңүз. | Only you (the owner) see the rates. Staff see only their own earnings, payouts and balance — unless you turn it off. |  |
| `payroll.total` | Заработали все за период | Мезгил ичинде баары иштеп тапты | Everyone earned for the period |  |
| `payroll.thisMonth` | Этот месяц | Ушул ай | This month |  |
| `payroll.lastMonth` | Прошлый месяц | Өткөн ай | Last month |  |
| `payroll.nobody` | В точке пока нет сотрудников | Филиалда азырынча кызматкер жок | No employees at the location yet |  |
| `payroll.clients` | ƒ 5 клиентов | ƒ 5 кардар | ƒ 5 clients |  |
| `payroll.shifts` | ƒ 5 смен | ƒ 5 смена | ƒ 5 shifts | ⚠️ «Смена» оставлена как есть |
| `payroll.revenue` | Выручка | Түшкөн акча | Revenue | ⚠️ «Выручка» → «Түшкөн акча» |
| `payroll.earned` | Заработано | Иштеп тапты | Earned |  |
| `payroll.partPercent` | Процент | Пайыз | Percent |  |
| `payroll.partClient` | За клиентов | Кардарлар үчүн | Per client |  |
| `payroll.partShift` | За смены | Сменалар үчүн | Per shift |  |
| `payroll.partMonth` | Оклад | Оклад | Salary | ⚠️ «Оклад» оставлен как есть |
| `payroll.noRate` | ставка не задана | ставка коюлган эмес | no rate set |  |
| `payroll.rates` | Ставки | Ставкалар | Rates |  |
| `payroll.ratesHint` | Ставка «для всех» действует на каждого, у кого нет своей. Своя ставка — поверх неё. | «Баары үчүн» ставкасы өз ставкасы жок ар бир кишиге колдонулат. Өз ставкасы анын ордуна иштейт. | The “for everyone” rate applies to anyone without their own. A personal rate overrides it. |  |
| `payroll.defaultTitle` | Для всех (по умолчанию) | Баары үчүн (демейки) | For everyone (default) |  |
| `payroll.asDefault` | как у всех | баарындай | same as everyone |  |
| `payroll.own` | своя ставка | өз ставкасы | personal rate |  |
| `payroll.edit` | Изменить | Өзгөртүү | Edit |  |
| `payroll.setOwn` | Задать свою | Өзүнчө коюу | Set personal |  |
| `payroll.backToDefault` | Сделать как у всех | Баарындай кылуу | Same as everyone |  |
| `payroll.confirmBackToDefault` | ƒ Азамат снова будет получать по ставке «для всех» (с выбранной даты). Продолжить? | ƒ Азамат кайра «баары үчүн» ставкасы менен алат (тандалган датадан баштап). Улантасызбы? | ƒ Азамат will again be paid by the “for everyone” rate (from the chosen date). Continue? |  |
| `payroll.percent` | Процент от выручки, % | Түшкөн акчадан пайыз, % | Percent of revenue, % |  |
| `payroll.percentBase` | Процент от чего | Эмнеден пайыз | Percent of what |  |
| `payroll.baseOwn` | своих клиентов | өз кардарларынан | own clients |  |
| `payroll.baseOrg` | всей точки | бүт филиалдан | whole location |  |
| `payroll.perClient` | За каждого клиента, сом | Ар бир кардар үчүн, сом | Per client, som |  |
| `payroll.perShift` | За смену, сом | Смена үчүн, сом | Per shift, som |  |
| `payroll.perMonth` | Оклад в месяц, сом | Айлык оклад, сом | Monthly salary, som |  |
| `payroll.effectiveFrom` | Действует с | Күчүнө кирет | Valid from |  |
| `payroll.effectiveHint` | Дни до этой даты считаются по прежней ставке. | Бул датага чейинки күндөр мурунку ставка менен эсептелет. | Days before this date are counted by the previous rate. |  |
| `payroll.save` | Сохранить ставку | Ставканы сактоо | Save rate |  |
| `payroll.saved` | Ставка сохранена | Ставка сакталды | Rate saved |  |
| `payroll.invalidPercent` | Процент — число от 0 до 100, например 30 или 30,5 | Пайыз — 0дөн 100гө чейинки сан, мисалы 30 же 30,5 | Percent is a number from 0 to 100, e.g. 30 or 30.5 |  |
| `payroll.invalidMoney` | Суммы — числа, например 500. Пусто — не используется | Суммалар — сандар, мисалы 500. Бош болсо — колдонулбайт | Amounts are numbers, e.g. 500. Empty — not used |  |
| `payroll.invalidDate` | Укажите дату | Датаны көрсөтүңүз | Choose a date |  |
| `payroll.shiftNote` | Смена — день, когда у человека была хотя бы одна оплата в этой точке. | Смена — кишинин ушул филиалда жок дегенде бир төлөмү болгон күн. | A shift is a day when the person had at least one payment at this location. |  |
| `payroll.history` | История изменений ставок | Ставкалардын өзгөрүү тарыхы | Rate change history |  |
| `payroll.historyItem` | ƒ для Азамат, с Тимур | ƒ Азамат үчүн, Тимур баштап | ƒ for Азамат, from Тимур |  |
| `payroll.forAll` | всех | баары | everyone |  |
| `payroll.summaryNone` | — | — | — |  |
| `payroll.perShiftShort` | ƒ 500 сом за смену | ƒ сменасына 500 сом | ƒ 500 сом per shift |  |
| `payroll.perClientShort` | ƒ 500 сом за клиента | ƒ кардарына 500 сом | ƒ 500 сом per client |  |
| `payroll.perMonthShort` | ƒ оклад 500 сом | ƒ оклад 500 сом | ƒ salary 500 сом |  |
| `payroll.percentShort` | ƒ 40 % от выручки всей точки | ƒ бүт филиалдын түшкөн акчасынан 40 % | ƒ 40 % of the whole location's revenue | ⚠️ Порядок слов: «өз кардарларынан 40 %» |
| `payroll.baseOwnHint` | Процент от денег своих клиентов: больше клиентов — больше зарплата. | Өз кардарларынын акчасынан пайыз: кардар көп болсо — айлык да көп. | Percent of own clients' money: more clients — higher pay. |  |
| `payroll.moreOptions` | Ещё варианты | Дагы варианттар | More options |  |
| `payroll.baseOrgOption` | Процент от выручки всей точки, а не своих клиентов | Өз кардарларынан эмес, бүт филиалдын түшкөн акчасынан пайыз | Percent of the whole location's revenue, not own clients |  |
| `payroll.baseOrgHint` | Обычно нужно только управляющему. Если так поставить мастерам — все получат одинаково, сколько бы клиентов у кого ни было. | Адатта башкаруучуга гана керек. Мастерлерге ушундай коюлса, кимде канча кардар болбосун, баары бирдей алат. | Usually only for a manager. If barbers get this, everyone earns the same no matter how many clients they had. |  |
| `payroll.baseOrgHintPerson` | Этот человек получает процент от выручки всей точки, а не только своих клиентов. Так обычно платят управляющему. Суммы выше (за клиента, смену, оклад) тоже считаются. | Бул киши өз кардарларынан гана эмес, бүт филиалдын түшкөн акчасынан пайыз алат. Адатта башкаруучуга ушинтип төлөшөт. Жогорудагы суммалар (кардар, смена, оклад үчүн) да эсептелет. | This person gets a percent of the whole location's revenue, not just own clients. Managers are usually paid this way. The amounts above (per client, shift, salary) still count. |  |
| `payroll.left` | Остаток | Калдык | Balance |  |
| `payroll.leftAll` | Остаток за всё время | Бардык убакыттагы калдык | Balance (all time) |  |
| `payroll.overpaidLabel` | Переплата | Ашыкча төлөнгөн | Overpaid |  |
| `payroll.overpaidHint` | Выплачено больше, чем заработано | Иштеп тапканынан көп төлөнгөн | Paid more than earned |  |
| `payroll.allTime` | Всё время | Бардык убакыт | All time |  |
| `payroll.totalLeft` | Осталось выплатить всем | Баарына төлөнө турган калдык | Left to pay everyone |  |
| `payroll.overLeft` | ƒ Это больше остатка на 500 сом — остаток уйдёт в минус. Напишите в комментарии, за что (например, «аванс»). | ƒ Бул калдыктан 500 сом көп — калдык минуска кетет. Комментарийге эмне үчүн экенин жазыңыз (мисалы, «аванс»). | ƒ This is 500 сом more than the balance — it will go negative. Write what it is for in the comment (e.g. “advance”). |  |
| `payroll.commentRequired` | Сумма больше остатка — напишите комментарий (например, «аванс») | Сумма калдыктан көп — комментарий жазыңыз (мисалы, «аванс») | The amount is more than the balance — write a comment (e.g. “advance”) |  |
| `payroll.payCommentRequired` | Комментарий (обязательно) | Комментарий (милдеттүү) | Comment (required) |  |
| `payroll.payoutEdit` | Изменить | Өзгөртүү | Edit |  |
| `payroll.payoutDelete` | Удалить | Өчүрүү | Delete |  |
| `payroll.payoutEditTitle` | Изменить выплату | Төлөмдү өзгөртүү | Edit payout |  |
| `payroll.payoutSave` | Сохранить | Сактоо | Save |  |
| `payroll.payoutSaved` | Сохранено. Сотрудник получит уведомление. | Сакталды. Кызматкерге билдирүү барат. | Saved. The employee will be notified. |  |
| `payroll.confirmDeletePayout` | ƒ Удалить выплату 500 сом? Сотрудник получит уведомление. | ƒ 500 сом төлөмүн өчүрөсүзбү? Кызматкерге билдирүү барат. | ƒ Delete the payout of 500 сом? The employee will be notified. |  |
| `payroll.payoutLocked` | Сотрудник подтвердил — изменить может только админ | Кызматкер ырастады — админ гана өзгөртө алат | Confirmed by the employee — only the admin can change it |  |
| `payroll.payoutEdited` | ƒ изменено: Азамат, 5 | ƒ өзгөртүлдү: Азамат, 5 | ƒ edited: Азамат, 5 |  |
| `payroll.payoutNotFound` | Выплата не найдена или уже подтверждена | Төлөм табылган жок же мурунтан ырасталган | Payout not found or already confirmed |  |
| `payroll.leftHint` | Заработано за всё время минус выплаты | Бардык убакытта иштеп тапканы минус төлөмдөр | Earned all time minus payouts |  |
| `payroll.accruedAll` | Заработано за всё время | Бардык убакытта иштеп тапты | Earned all time |  |
| `payroll.paidTotal` | Выплачено | Төлөндү | Paid |  |
| `payroll.pendingTotal` | Ждёт подтверждения | Ырастоону күтүүдө | Awaiting confirmation |  |
| `payroll.pendingBadge` | ждёт подтверждения | ырастоону күтүүдө | awaiting confirmation |  |
| `payroll.rejectedBadge` | не подтвердил(а) выплату | төлөмдү ырастаган жок | did not confirm a payout |  |
| `payroll.more` | Подробнее | Толугураак | Details |  |
| `payroll.staffSees` | Сотрудники видят свои деньги | Кызматкерлер өз акчасын көрүшөт | Employees see their money |  |
| `payroll.staffSeesHint` | Заработок, выплаты и остаток — каждый только свои. Ставки и проценты не видны. | Табыш, төлөмдөр жана калдык — ар ким өзүнүкүн гана. Ставкалар жана пайыздар көрүнбөйт. | Earnings, payouts and balance — everyone sees only their own. Rates and percents are hidden. |  |
| `payroll.staffSeesOn` | Видят | Көрүшөт | Visible |  |
| `payroll.staffSeesOff` | Не видят | Көрүшпөйт | Hidden |  |
| `payroll.personSees` | Видит свои деньги | Өз акчасын көрөт | Sees their money |  |
| `payroll.personSeesDefault` | ƒ Как у всех (да) | ƒ Баарындай (ооба) | ƒ Like everyone (yes) |  |
| `payroll.personSeesShow` | Показывать | Көрсөтүү | Show |  |
| `payroll.personSeesHide` | Не показывать | Көрсөтпөө | Don't show |  |
| `payroll.breakdown` | Из чего сложилось | Эмнеден турат | How it adds up |  |
| `payroll.rate` | Ставка | Ставка | Rate |  |
| `payroll.reportsTitle` | Отчёты за период | Мезгил ичиндеги отчёттор | Reports for the period |  |
| `payroll.payouts` | Выплаты | Төлөмдөр | Payouts |  |
| `payroll.noPayouts` | Выплат пока не было | Азырынча төлөм болгон жок | No payouts yet |  |
| `payroll.pay` | Выплатить | Төлөп берүү | Pay out |  |
| `payroll.payTitle` | ƒ Выплата: Азамат | ƒ Төлөм: Азамат | ƒ Payout: Азамат |  |
| `payroll.payHint` | Сотрудник увидит зелёную табличку и подтвердит, что получил. До ответа сумма уже вычитается из остатка. Пока он не нажал «Получил(а)», выплату можно изменить или удалить. | Кызматкер жашыл тактачаны көрүп, алганын ырастайт. Жооп бергенге чейин сумма калдыктан кемитилет. Ал «Алдым» баскычын баса электе төлөмдү өзгөртүүгө же өчүрүүгө болот. | The employee will see a green card and confirm they received it. Until then the amount is already subtracted from the balance. Until they tap “Received”, you can edit or delete the payout. |  |
| `payroll.payAmount` | Сумма | Сумма | Amount |  |
| `payroll.payComment` | Комментарий (необязательно) | Комментарий (милдеттүү эмес) | Comment (optional) |  |
| `payroll.paySend` | Отправить | Жөнөтүү | Send |  |
| `payroll.paySent` | Отправлено. Ждём подтверждения. | Жөнөтүлдү. Ырастоону күтөбүз. | Sent. Waiting for confirmation. |  |
| `payroll.payInvalid` | Введите сумму больше нуля | Нөлдөн чоң сумма жазыңыз | Enter an amount greater than zero |  |
| `payroll.payoutStatus.PENDING` | ждёт подтверждения | ырастоону күтүүдө | awaiting confirmation |  |
| `payroll.payoutStatus.ACCEPTED` | получено | алынды | received |  |
| `payroll.payoutStatus.REJECTED` | не получал(а) | алган жок | not received |  |
| `payroll.payoutBy` | ƒ отправил(а) Азамат | ƒ Азамат жөнөттү | ƒ sent by Азамат |  |
| `payroll.backToList` | Зарплата | Айлык | Payroll |  |
| `payroll.notStaff` | Этот человек не работает в точке | Бул киши филиалда иштебейт | This person doesn't work at the location |  |
| `myPay.title` | Мои деньги | Менин акчам | My money |  |
| `myPay.hint` | Сколько вы заработали, сколько вам выплатили и сколько осталось получить. Считает приложение по вашим отчётам. | Канча иштеп таптыңыз, канча төлөндү жана дагы канча алышыңыз керек. Колдонмо сиздин отчётторуңуз боюнча эсептейт. | How much you earned, how much you were paid and how much is left. Calculated by the app from your reports. |  |
| `myPay.earnedPeriod` | Заработано за период | Мезгил үчүн иштеп тапты | Earned for the period |  |
| `myPay.left` | Осталось получить | Алышыңыз керек | Left to receive |  |
| `myPay.overpaid` | ƒ Вам выплатили на 500 сом больше, чем заработано | ƒ Сизге иштеп тапканыңыздан 500 сом көп төлөндү | ƒ You were paid 500 сом more than you earned |  |
| `myPay.payoutsTitle` | Мои выплаты | Менин төлөмдөрүм | My payouts |  |
| `myPay.payoutsHint` | Здесь ваши выплаты: что отправил владелец и что вы подтвердили. | Бул жерде сиздин төлөмдөрүңүз: ээси эмне жөнөттү жана сиз эмнени ырастадыңыз. | Your payouts: what the owner sent and what you confirmed. |  |
| `myPay.orgs` | Точки | Филиалдар | Locations |  |
| `payoutNotify.changedTitle` | Выплата изменена | Төлөм өзгөртүлдү | Payout changed |  |
| `payoutNotify.changedBody` | ƒ Тимур изменил(а) выплату: было 5, стало 5. | ƒ Тимур төлөмдү өзгөрттү: 5 эле, 5 болду. | ƒ Тимур changed the payout: was 5, now 5. |  |
| `payoutNotify.deletedTitle` | Выплата удалена | Төлөм өчүрүлдү | Payout deleted |  |
| `payoutNotify.deletedBody` | ƒ Тимур удалил(а) выплату 500 сом. | ƒ Тимур 500 сом төлөмүн өчүрдү. | ƒ Тимур deleted the payout of 500 сом. |  |
| `payoutNotify.forPerson` | ƒ Сотрудник: Азамат | ƒ Кызматкер: Азамат | ƒ Employee: Азамат |  |
| `payoutNotify.comment` | ƒ Комментарий: 5 | ƒ Комментарий: 5 | ƒ Comment: 5 |  |
| `payoutNotify.newTitle` | Новая выплата | Жаңы төлөм | New payout |  |
| `payoutNotify.newBody` | ƒ Тимур отправил(а) вам 500 сом (Центр). Подтвердите: «Получил(а)» или «Не получал(а)». | ƒ Тимур сизге 500 сом жөнөттү (Центр). Ырастаңыз: «Алдым» же «Алган жокмун». | ƒ Тимур sent you 500 сом (Центр). Please confirm: “Received” or “Not received”. |  |
| `payoutNotify.acceptedTitle` | Выплата получена | Төлөм алынды | Payout received |  |
| `payoutNotify.acceptedBody` | ƒ Азамат подтвердил(а) получение 500 сом (Центр). | ƒ Азамат 500 сом алганын ырастады (Центр). | ƒ Азамат confirmed receiving 500 сом (Центр). |  |
| `payoutNotify.rejectedTitle` | Выплату не получили | Төлөм алынган жок | Payout not received |  |
| `payoutNotify.rejectedBody` | ƒ Азамат не получал(а) 500 сом (Центр). | ƒ Азамат 500 сом алган жок (Центр). | ƒ Азамат did not receive 500 сом (Центр). |  |
| `payoutBanner.text` | ƒ Тимур отправил(а) вам 500 сом | ƒ Тимур сизге 500 сом жөнөттү | ƒ Тимур sent you 500 сом |  |
| `payoutBanner.from` | ƒ Азамат отправил(а) вам | ƒ Азамат сизге жөнөттү | ƒ Азамат sent you |  |
| `payoutBanner.accept` | Получил(а) | Алдым | Received |  |
| `payoutBanner.reject` | Не получал(а) | Алган жокмун | Not received |  |
| `payoutBanner.confirmReject` | Точно не получали? Владелец увидит, что вы не подтвердили. | Чын эле алган жоксузбу? Ээси сиз ырастабаганыңызды көрөт. | Are you sure you didn't receive it? The owner will see that you didn't confirm. |  |
| `payoutBanner.accepted` | ƒ Получено: 500 сом | ƒ Алынды: 500 сом | ƒ Received: 500 сом |  |
| `payoutBanner.open` | Мои деньги | Менин акчам | My money |  |
| `payoutBanner.gone` | Эту выплату уже изменили или отменили. Посмотрите уведомления. | Бул төлөм өзгөртүлгөн же жокко чыгарылган. Билдирмелерди караңыз. | This payout has already been changed or cancelled. Check your notifications. |  |
| `payoutBanner.org` | ƒ Точка: Азамат | ƒ Филиал: Азамат | ƒ Location: Азамат |  |
| `feedback.title` | Жалобы и предложения | Даттануулар жана сунуштар | Complaints and suggestions |  |
| `feedback.hint` | Напишите, что неудобно, что сломалось или что добавить. Читает только администратор приложения — владелец и коллеги не видят. | Эмне ыңгайсыз, эмне бузулду же эмнени кошуу керек — жазыңыз. Колдонмонун администратору гана окуйт — ээси жана кесиптештер көрбөйт. | Write what is inconvenient, what broke or what to add. Only the app administrator reads this — the owner and colleagues don't see it. |  |
| `feedback.placeholder` | Например: хочу видеть итог за неделю на главной | Мисалы: башкы бетте жуманын жыйынтыгын көргүм келет | For example: I want to see the weekly total on the main screen |  |
| `feedback.send` | Отправить | Жөнөтүү | Send |  |
| `feedback.sent` | Спасибо! Сообщение отправлено. | Рахмат! Билдирүү жөнөтүлдү. | Thank you! Message sent. |  |
| `feedback.invalid` | Напишите текст (до 2000 символов) | Текст жазыңыз (2000 белгиге чейин) | Write a message (up to 2000 characters) |  |
| `feedback.mine` | Мои сообщения | Менин билдирүүлөрүм | My messages |  |
| `feedback.reply` | Ответ | Жооп | Reply |  |
| `feedback.status.NEW` | новое | жаңы | new |  |
| `feedback.status.ACCEPTED` | принято | кабыл алынды | accepted |  |
| `feedback.status.DONE` | сделано | аткарылды | done |  |
| `feedback.status.REJECTED` | отклонено | четке кагылды | declined |  |
| `feedback.replyNotifyTitle` | Ответ на ваше сообщение | Сиздин билдирүүңүзгө жооп | Reply to your message |  |
| `subscription.soon` | ƒ Подписка заканчивается через 5 дней (оплачено до 20 ноября). | ƒ Жазылуу 5 күндөн кийин бүтөт (20 ноября чейин төлөнгөн). | ƒ Subscription ends in 5 days (paid until 20 ноября). | ⚠️ «Подписка» → «Жазылуу» |
| `subscription.lastDay` | ƒ Сегодня последний оплаченный день (20 ноября). | ƒ Бүгүн төлөнгөн акыркы күн (20 ноября). | ƒ Today is the last paid day (20 ноября). |  |
| `subscription.expired` | ƒ Подписка не оплачена — закончилась 20 ноября. Приложение работает, но, пожалуйста, оплатите. | ƒ Жазылуу төлөнгөн жок — 20 ноября бүткөн. Колдонмо иштейт, бирок төлөп коюңуз. | ƒ Subscription not paid — ended on 20 ноября. The app works, but please pay. |  |
| `subscription.contact` | Чтобы продлить, свяжитесь с администратором. | Узартуу үчүн администраторго кайрылыңыз. | To extend, contact the administrator. |  |
| `notifications.title` | Уведомления | Билдирүүлөр | Notifications |  |
| `notifications.bell` | Уведомления | Билдирүүлөр | Notifications |  |
| `notifications.unread` | ƒ Непрочитанных: 5 | ƒ Окула элек: 5 | ƒ Unread: 5 |  |
| `notifications.empty` | Уведомлений пока нет | Азырынча билдирүү жок | No notifications yet |  |
| `notifications.fromAdmin` | От администратора | Администратордон | From the administrator |  |
| `notifications.newOne` | Новое уведомление | Жаңы билдирүү | New notification |  |
| `notifications.open` | Открыть | Ачуу | Open |  |
| `notifications.dismiss` | Скрыть | Жашыруу | Hide |  |
| `notifications.newBadge` | Новое | Жаңы | New |  |
| `notifications.auto` | Уведомление приложения | Колдонмонун билдирүүсү | App notification |  |
| `notifications.readAll` | Прочитать все | Баарын окулду деп белгилөө | Mark all as read |  |
| `services.title` | Быстрые кнопки | Тез баскычтар | Quick buttons |  |
| `services.hint` | Ваши личные кнопки в форме нового отчёта: нажали — сумма, валюта и комментарий заполнены. Их видите только вы. | Жаңы отчёттун формасындагы сиздин жеке баскычтарыңыз: басканда сумма, валюта жана комментарий толтурулат. Аларды сиз гана көрөсүз. | Your personal buttons in the new report form: tap — amount, currency and comment are filled in. Only you see them. |  |
| `services.empty` | Кнопок пока нет — добавьте первую ниже | Азырынча баскыч жок — биринчисин төмөндө кошуңуз | No buttons yet — add the first one below |  |
| `services.name` | Название | Аталышы | Name |  |
| `services.namePlaceholder` | Стрижка | Чач кырктыруу | Haircut |  |
| `services.amount` | Цена | Баасы | Price |  |
| `services.add` | Добавить | Кошуу | Add |  |
| `services.remove` | Убрать | Алып салуу | Remove |  |
| `services.confirmRemove` | ƒ Убрать кнопку «5»? Старые отчёты не изменятся. | ƒ «5» баскычын алып саласызбы? Эски отчёттор өзгөрбөйт. | ƒ Remove the “5” button? Old reports won't change. |  |
| `services.invalid` | Введите название и цену больше нуля | Аталышын жана нөлдөн чоң бааны жазыңыз | Enter a name and a price greater than zero |  |
| `services.limit` | Не больше 30 кнопок | 30 баскычтан ашпайт | No more than 30 buttons |  |
| `services.quick` | Быстрые кнопки | Тез баскычтар | Quick buttons |  |
| `cash.title` | Сверка наличных | Накталай акчаны текшерүү | Cash check | ⚠️ «Сверка наличных» |
| `cash.hint` | Сколько наличных реально лежит в кассе за этот день. | Ушул күнү кассада чындыгында канча накталай акча бар. | How much cash is actually in the till for this day. |  |
| `cash.expected` | По отчётам | Отчёттор боюнча | By reports |  |
| `cash.counted` | В кассе | Кассада | In the till |  |
| `cash.diff` | Разница | Айырма | Difference |  |
| `cash.match` | сходится | дал келет | matches |  |
| `cash.short` | ƒ не хватает 500 сом | ƒ 500 сом жетпейт | ƒ 500 сом missing |  |
| `cash.over` | ƒ лишние 500 сом | ƒ 500 сом ашык | ƒ 500 сом extra |  |
| `cash.save` | Сохранить | Сактоо | Save |  |
| `cash.saved` | Сохранено | Сакталды | Saved |  |
| `cash.invalid` | Введите сумму, например 12000 или 0 | Сумманы жазыңыз, мисалы 12000 же 0 | Enter an amount, e.g. 12000 or 0 |  |
| `cash.by` | ƒ посчитал(а) Азамат | ƒ Азамат санады | ƒ counted by Азамат |  |
| `exportXlsx.yes` | да | ооба | yes |  |
| `exportXlsx.columns.date` | Дата | Дата | Date |  |
| `exportXlsx.columns.time` | Время | Убакыт | Time |  |
| `exportXlsx.columns.master` | Сотрудник | Кызматкер | Employee |  |
| `exportXlsx.columns.enteredBy` | Внёс | Ким киргизди | Entered by |  |
| `exportXlsx.columns.amount` | Сумма | Сумма | Amount |  |
| `exportXlsx.columns.currency` | Валюта | Валюта | Currency |  |
| `exportXlsx.columns.paymentType` | Тип оплаты | Төлөм түрү | Payment type |  |
| `exportXlsx.columns.comment` | Комментарий | Комментарий | Comment |  |
| `exportXlsx.columns.photo` | Фото | Сүрөт | Photo |  |
| `exportXlsx.columns.late` | Отправлен позже | Кечигип жөнөтүлгөн | Sent late |  |
| `exportXlsx.columns.duplicate` | Возможный дубль | Кайталанышы мүмкүн | Possible duplicate |  |
| `exportXlsx.columns.edited` | Изменён | Өзгөртүлгөн | Edited |  |
| `exportXlsx.button` | Excel | Excel | Excel |  |
| `exportXlsx.hint` | Скачать отчёты за выбранный период в Excel | Тандалган мезгилдеги отчётторду Excel'ге жүктөп алуу | Download reports for the chosen period as Excel |  |
| `admin.newCount` | ƒ Новых: 5 | ƒ Жаңы: 5 | ƒ New: 5 |  |
| `admin.title` | Админка | Админка | Admin |  |
| `admin.summary` | ƒ Барбершопов: 5 · точек: 5 · пользователей: 5 | ƒ Барбершоптор: 5 · филиалдар: 5 · колдонуучулар: 5 | ƒ Barbershops: 5 · locations: 5 · users: 5 |  |
| `admin.businesses` | Барбершопы | Барбершоптор | Barbershops |  |
| `admin.noBusinesses` | Пока нет ни одного барбершопа | Азырынча бир да барбершоп жок | No barbershops yet |  |
| `admin.owner` | Владелец | Ээси | Owner |  |
| `admin.staff` | ƒ 5 сотрудников | ƒ 5 кызматкер | ƒ 5 employees |  |
| `admin.today` | Сегодня | Бүгүн | Today |  |
| `admin.noReportsToday` | сегодня оплат нет | бүгүн төлөм жок | no payments today |  |
| `admin.archived` | в архиве | архивде | archived |  |
| `admin.newBusiness` | Новый барбершоп | Жаңы барбершоп | New barbershop |  |
| `admin.newBusinessHint` | Создаётся барбершоп, его первая точка и аккаунт владельца. | Барбершоп, анын биринчи филиалы жана ээсинин аккаунту түзүлөт. | Creates the barbershop, its first location and the owner's account. |  |
| `admin.businessName` | Название барбершопа | Барбершоптун аталышы | Barbershop name |  |
| `admin.firstOrgName` | Название первой точки | Биринчи филиалдын аталышы | First location name |  |
| `admin.ownerName` | Имя владельца | Ээсинин аты | Owner's name |  |
| `admin.ownerLogin` | Логин владельца | Ээсинин логини | Owner's login |  |
| `admin.createBusiness` | Создать барбершоп | Барбершоп түзүү | Create barbershop |  |
| `admin.businessCreated` | Барбершоп создан. Передайте владельцу логин и пароль: | Барбершоп түзүлдү. Ээсине логин жана сырсөздү бериңиз: | Barbershop created. Give the owner the login and password: |  |
| `admin.invalidBusinessName` | Введите название барбершопа | Барбершоптун аталышын жазыңыз | Enter the barbershop name |  |
| `admin.invalidOrgName` | Введите название точки | Филиалдын аталышын жазыңыз | Enter the location name |  |
| `admin.addOrg` | Добавить точку | Филиал кошуу | Add location |  |
| `admin.orgName` | Название точки | Филиалдын аталышы | Location name |  |
| `admin.orgCreated` | Точка добавлена | Филиал кошулду | Location added |  |
| `admin.resetTitle` | Сбросить пароль | Сырсөздү жаңыртуу | Reset password |  |
| `admin.resetHint` | Любому пользователю, кроме себя. Старый пароль и все входы перестанут работать. | Өзүңүздөн башка каалаган колдонуучуга. Эски сырсөз жана бардык кирүүлөр иштебей калат. | For any user except yourself. The old password and all sessions will stop working. |  |
| `admin.userLogin` | Логин пользователя | Колдонуучунун логини | User's login |  |
| `admin.resetDone` | ƒ Новый пароль для Азамат: | ƒ Азамат үчүн жаңы сырсөз: | ƒ New password for Азамат: |  |
| `admin.resetSelf` | Свой пароль меняйте в «Сменить пароль». | Өз сырсөзүңүздү «Сырсөздү өзгөртүү» бөлүмүнөн өзгөртүңүз. | Change your own password in “Change password”. |  |
| `admin.orgStaff` | Сотрудники | Кызматкерлер | Employees |  |
| `admin.openOrg` | Открыть | Ачуу | Open |  |
| `admin.back` | ← Админка | ← Админка | ← Admin |  |
| `admin.selfAction` | Это действие нельзя применить к себе. | Бул аракетти өзүңүзгө колдонууга болбойт. | This action can't be applied to yourself. |  |
| `admin.adminProtected` | Администратора нельзя заблокировать, удалить или сбросить ему пароль отсюда. | Администраторду бул жерден бөгөттөөгө, өчүрүүгө же сырсөзүн жаңыртууга болбойт. | An administrator can't be blocked, deleted or have their password reset here. |  |
| `admin.ownerProtected` | Владельца нельзя убрать из его точки или сменить ему роль. | Ээсин өз филиалынан чыгарууга же ролун өзгөртүүгө болбойт. | The owner can't be removed from their location or have their role changed. |  |
| `admin.hasReports` | Есть отчёты — удалить нельзя, только заблокировать (история и деньги сохранятся). | Отчёттор бар — өчүрүүгө болбойт, бөгөттөөгө гана болот (тарых жана акча сакталат). | There are reports — can't delete, only block (history and money are kept). |  |
| `admin.userHasData` | У пользователя есть отчёты или история — удалить нельзя, только заблокировать. | Колдонуучунун отчёттору же тарыхы бар — өчүрүүгө болбойт, бөгөттөөгө гана болот. | The user has reports or history — can't delete, only block. |  |
| `admin.nav.overview` | Обзор | Сереп | Overview |  |
| `admin.nav.reports` | Отчёты | Отчёттор | Reports |  |
| `admin.nav.users` | Пользователи | Колдонуучулар | Users |  |
| `admin.nav.notify` | Уведомления | Билдирүүлөр | Notifications |  |
| `admin.nav.feedback` | Отзывы | Пикирлер | Feedback | ⚠️ «Отзывы» → «Пикирлер» |
| `admin.nav.payouts` | Выплаты | Төлөмдөр | Payouts |  |
| `admin.nav.log` | Журнал | Журнал | Log |  |
| `admin.nav.app` | Открыть приложение | Колдонмону ачуу | Open app |  |
| `admin.payoutsTitle` | Выплаты | Төлөмдөр | Payouts |  |
| `admin.payoutsHint` | Все выплаты сотрудникам по всем барбершопам. Админ может изменить или удалить любую, даже подтверждённую — сотрудник и владелец получат уведомление. | Бардык барбершоптордогу кызматкерлерге төлөмдөр. Админ каалаганын, ырасталганын да өзгөртүп же өчүрө алат — кызматкерге жана ээсине билдирүү барат. | All payouts to staff across all barbershops. The admin can edit or delete any, even confirmed — the employee and the owner get a notification. |  |
| `admin.payoutsEmpty` | Выплат пока нет | Төлөмдөр азырынча жок | No payouts yet |  |
| `admin.payoutsAll` | Все | Баары | All |  |
| `admin.payoutsDeleted` | Удалённые | Өчүрүлгөндөр | Deleted |  |
| `admin.payoutTo` | ƒ Азамат @azamat | ƒ Азамат @azamat | ƒ Азамат @azamat |  |
| `admin.payoutDeletedBadge` | удалена | өчүрүлгөн | deleted |  |
| `admin.feedbackTitle` | Жалобы и предложения | Даттануулар жана сунуштар | Complaints and suggestions |  |
| `admin.feedbackHint` | Пишут все: мастера, управляющие, владельцы. Ответ приходит автору в колокольчик. | Баары жазат: мастерлер, башкаруучулар, ээлер. Жооп авторго коңгуроо аркылуу барат. | Everyone writes: barbers, managers, owners. The reply goes to the author's bell. |  |
| `admin.feedbackEmpty` | Пока никто ничего не написал | Азырынча эч ким эч нерсе жазган жок | Nobody has written anything yet |  |
| `admin.feedbackFrom` | ƒ Азамат @azamat | ƒ Азамат @azamat | ƒ Азамат @azamat |  |
| `admin.feedbackStatus` | Статус | Абалы | Status |  |
| `admin.feedbackReply` | Ответ автору | Авторго жооп | Reply to author |  |
| `admin.feedbackReplyHint` | Если ответ новый или изменён — автору придёт уведомление. | Жооп жаңы же өзгөртүлгөн болсо — авторго билдирүү барат. | If the reply is new or changed, the author gets a notification. |  |
| `admin.feedbackSave` | Сохранить | Сактоо | Save |  |
| `admin.feedbackSaved` | Сохранено | Сакталды | Saved |  |
| `admin.feedbackFilterAll` | Все | Баары | All |  |
| `admin.subscription` | Подписка | Жазылуу | Subscription |  |
| `admin.subNone` | не ведётся | жүргүзүлбөйт | not tracked |  |
| `admin.subUntil` | ƒ оплачено до 20 ноября · осталось 5 дн. | ƒ 20 ноября чейин төлөнгөн · 5 күн калды | ƒ paid until 20 ноября · 5 d. left |  |
| `admin.subExpired` | ƒ не оплачено с 20 ноября · 5 дн. | ƒ 20 ноября баштап төлөнгөн эмес · 5 күн | ƒ unpaid since 20 ноября · 5 d. |  |
| `admin.subMonth` | +1 месяц | +1 ай | +1 month |  |
| `admin.subYear` | +1 год | +1 жыл | +1 year |  |
| `admin.subDate` | Указать дату | Датаны көрсөтүү | Set date |  |
| `admin.subClear` | Не вести | Жүргүзбөө | Don't track |  |
| `admin.subSave` | Сохранить | Сактоо | Save |  |
| `admin.subConfirmClear` | Перестать вести срок оплаты для этого барбершопа? Полоса «оплатите» пропадёт. | Бул барбершоптун төлөм мөөнөтүн жүргүзүүнү токтотосузбу? «Төлөңүз» тактасы жоголот. | Stop tracking the payment date for this barbershop? The “please pay” banner will disappear. |  |
| `admin.kpiUnpaid` | Не оплачено | Төлөнгөн эмес | Unpaid |  |
| `admin.addMember` | Добавить сотрудника | Кызматкер кошуу | Add employee |  |
| `admin.addMemberHint` | Новый человек получит временный пароль. Если логин уже есть — ему уйдёт приглашение в эту точку. | Жаңы киши убактылуу сырсөз алат. Логин мурунтан бар болсо — ага ушул филиалга чакыруу кетет. | A new person gets a temporary password. If the login exists, they get an invitation to this location. |  |
| `admin.addModeNew` | Новый человек | Жаңы киши | New person |  |
| `admin.addModeInvite` | Пригласить по логину | Логин боюнча чакыруу | Invite by login |  |
| `admin.inviteSent` | ƒ Приглашение отправлено: Азамат. Ему пришло уведомление. | ƒ Чакыруу жөнөтүлдү: Азамат. Ага билдирүү барды. | ƒ Invitation sent: Азамат. They got a notification. |  |
| `admin.memberCreated` | Сотрудник добавлен. Передайте логин и пароль: | Кызматкер кошулду. Логин жана сырсөздү бериңиз: | Employee added. Give them the login and password: |  |
| `admin.memberInvited` | Такой человек уже есть — ему отправлено приглашение в эту точку. | Мындай киши бар — ага ушул филиалга чакыруу жөнөтүлдү. | This person already exists — an invitation to this location was sent. |  |
| `admin.notifyTitle` | Уведомления | Билдирүүлөр | Notifications |  |
| `admin.notifyHint` | Придут в колокольчик в приложении. Админу уведомления не приходят. | Колдонмодогу коңгуроого келет. Администраторго билдирүү келбейт. | They arrive in the bell in the app. The administrator doesn't receive notifications. |  |
| `admin.notifyHeading` | Заголовок | Аталышы | Title |  |
| `admin.notifyBody` | Текст | Текст | Text |  |
| `admin.notifyTo` | Кому | Кимге | To |  |
| `admin.notifyAll` | Всем | Баарына | Everyone |  |
| `admin.notifyOrg` | Точке / людям | Филиалга / адамдарга | Location / people |  |
| `admin.notifyRoles` | Роли | Ролдор | Roles |  |
| `admin.rolesPlural.OWNER` | Владельцы | Ээлер | Owners |  |
| `admin.rolesPlural.MANAGER` | Управляющие | Башкаруучулар | Managers |  |
| `admin.rolesPlural.MASTER` | Мастера | Мастерлер | Barbers |  |
| `admin.notifyPickOrg` | Точка | Филиал | Location |  |
| `admin.notifyPeople` | Люди | Адамдар | People |  |
| `admin.notifySelectAll` | Отметить всех | Баарын белгилөө | Select all |  |
| `admin.notifySelectNone` | Снять всех | Баарын алып салуу | Clear all |  |
| `admin.notifySend` | Отправить | Жөнөтүү | Send |  |
| `admin.notifySent` | ƒ Отправлено: 5 людям | ƒ Жөнөтүлдү: 5 адамга | ƒ Sent to 5 people |  |
| `admin.notifyNobody` | Никого не выбрано | Эч ким тандалган жок | Nobody selected |  |
| `admin.notifyInvalid` | Введите заголовок и текст | Аталышын жана текстин жазыңыз | Enter a title and text |  |
| `admin.notifyHistory` | Отправленные | Жөнөтүлгөндөр | Sent |  |
| `admin.notifyRead` | ƒ прочитали 5 из 5 | ƒ 5 адамдан 5 окуду | ƒ read by 5 of 5 |  |
| `admin.notifyAudienceAll` | ƒ Всем: мастера | ƒ Баарына: мастера | ƒ Everyone: мастера |  |
| `admin.notifyAudienceOrg` | ƒ Центр: 5 чел. | ƒ Центр: 5 адам | ƒ Центр: 5 ppl. |  |
| `admin.notifyEdit` | Изменить | Өзгөртүү | Edit |  |
| `admin.notifyDelete` | Удалить | Өчүрүү | Delete |  |
| `admin.notifySave` | Сохранить | Сактоо | Save |  |
| `admin.notifyCancel` | Отмена | Жокко чыгаруу | Cancel |  |
| `admin.notifyResend` | Показать снова как новое (у всех загорится колокольчик) | Кайра жаңы катары көрсөтүү (баарында коңгуроо күйөт) | Show again as new (everyone's bell will light up) |  |
| `admin.notifyConfirmDelete` | ƒ Удалить уведомление «Собрание»? Оно исчезнет у всех получателей. Вернуть нельзя. | ƒ «Собрание» билдирүүсүн өчүрөсүзбү? Ал бардык алуучулардан жоголот. Кайтарууга болбойт. | ƒ Delete the notification “Собрание”? It will disappear for all recipients. This can't be undone. |  |
| `admin.kpi.today` | Оплат сегодня | Бүгүнкү төлөмдөр | Payments today |  |
| `admin.kpi.sum` | Сумма сегодня | Бүгүнкү сумма | Amount today |  |
| `admin.kpi.masters` | Мастеров работало | Иштеген мастерлер | Barbers worked |  |
| `admin.kpi.orgs` | Активных точек | Активдүү филиалдар | Active locations |  |
| `admin.kpi.duplicates` | Возможных дублей | Кайталанышы мүмкүн | Possible duplicates |  |
| `admin.kpi.late` | Отправлено позже | Кечигип жөнөтүлгөн | Sent late |  |
| `admin.kpi.users` | Пользователей | Колдонуучулар | Users |  |
| `admin.kpi.blocked` | Заблокировано | Бөгөттөлгөн | Blocked |  |
| `admin.kpi.feedback` | Новых отзывов | Жаңы пикирлер | New feedback |  |
| `admin.tree` | Владельцы, барбершопы и точки | Ээлер, барбершоптор жана филиалдар | Owners, barbershops and locations |  |
| `admin.blocked` | заблокирован | бөгөттөлгөн | blocked |  |
| `admin.blockedOrg` | заблокирована | бөгөттөлгөн | blocked |  |
| `admin.tempPassword` | временный пароль | убактылуу сырсөз | temporary password |  |
| `admin.removed` | убран | чыгарылган | removed |  |
| `admin.block` | Заблокировать | Бөгөттөө | Block |  |
| `admin.unblock` | Разблокировать | Бөгөттөн чыгаруу | Unblock |  |
| `admin.blockOwner` | Заблокировать владельца | Ээсин бөгөттөө | Block owner |  |
| `admin.unblockOwner` | Разблокировать владельца | Ээсин бөгөттөн чыгаруу | Unblock owner |  |
| `admin.rename` | Переименовать | Атын өзгөртүү | Rename |  |
| `admin.delete` | Удалить | Өчүрүү | Delete |  |
| `admin.removeFromOrg` | Убрать из точки | Филиалдан чыгаруу | Remove from location |  |
| `admin.returnToOrg` | Вернуть | Кайтаруу | Bring back |  |
| `admin.openStats` | Итоги | Жыйынтык | Totals |  |
| `admin.openReports` | Отчёты | Отчёттор | Reports |  |
| `admin.reportsCount` | ƒ 5 отчётов | ƒ 5 отчёт | ƒ 5 reports |  |
| `admin.confirmTitle` | Подтвердите действие | Аракетти ырастаңыз | Confirm the action |  |
| `admin.confirmType` | ƒ Чтобы подтвердить, впишите: Центр | ƒ Ырастоо үчүн жазыңыз: Центр | ƒ To confirm, type: Центр |  |
| `admin.confirmBlockUser` | Человек не сможет войти, его выкинет со всех устройств. Отчёты и история останутся. Разблокировать можно в любой момент. | Киши кире албайт, бардык түзмөктөрдөн чыгарылат. Отчёттор жана тарых калат. Каалаган убакта бөгөттөн чыгарууга болот. | The person won't be able to sign in and will be signed out on all devices. Reports and history stay. You can unblock at any time. |  |
| `admin.confirmBlockOrg` | Точка пропадёт у всех сотрудников, отчёты в неё вносить будет нельзя. Данные останутся. | Филиал бардык кызматкерлерден жоголот, ага отчёт кошууга болбойт. Маалымат калат. | The location will disappear for all employees, and no reports can be added. Data stays. |  |
| `admin.confirmBlockBusiness` | Все точки барбершопа станут недоступны сотрудникам. Данные останутся. | Барбершоптун бардык филиалдары кызматкерлер үчүн жабылат. Маалымат калат. | All locations of the barbershop will become unavailable to employees. Data stays. |  |
| `admin.confirmDelete` | Удаление насовсем — вернуть будет нельзя. | Биротоло өчүрүү — кайтарууга болбойт. | Permanent deletion — it can't be undone. |  |
| `admin.confirmRemove` | Человек больше не будет видеть эту точку. Его отчёты останутся. Вернуть можно в любой момент. | Киши бул филиалды мындан ары көрбөйт. Анын отчёттору калат. Каалаган убакта кайтарууга болот. | The person will no longer see this location. Their reports stay. You can bring them back at any time. |  |
| `admin.newName` | Новое название | Жаңы аталышы | New name |  |
| `admin.filters.all` | Все | Баары | All |  |
| `admin.filters.period` | Период | Мезгил | Period |  |
| `admin.filters.org` | Точка | Филиал | Location |  |
| `admin.filters.type` | Тип оплаты | Төлөм түрү | Payment type |  |
| `admin.filters.flag` | Отметки | Белгилер | Marks |  |
| `admin.filters.search` | Сотрудник или комментарий | Кызматкер же комментарий | Employee or comment |  |
| `admin.filters.apply` | Показать | Көрсөтүү | Show |  |
| `admin.flags.duplicates` | Дубли | Кайталоолор | Duplicates |  |
| `admin.flags.late` | Отправлено позже | Кечигип жөнөтүлгөн | Sent late |  |
| `admin.flags.deleted` | Удалённые | Өчүрүлгөн | Deleted |  |
| `admin.flags.photo` | С фото | Сүрөтү бар | With photo |  |
| `admin.table.date` | Дата | Дата | Date |  |
| `admin.table.time` | Время | Убакыт | Time |  |
| `admin.table.org` | Точка | Филиал | Location |  |
| `admin.table.master` | Сотрудник | Кызматкер | Employee |  |
| `admin.table.amount` | Сумма | Сумма | Amount |  |
| `admin.table.type` | Тип | Түрү | Type |  |
| `admin.table.marks` | Отметки | Белгилер | Marks |  |
| `admin.table.comment` | Комментарий | Комментарий | Comment |  |
| `admin.found` | ƒ Найдено: 5 | ƒ Табылды: 5 | ƒ Found: 5 |  |
| `admin.sort.newest` | Сначала новые | Адегенде жаңылары | Newest first |  |
| `admin.sort.oldest` | Сначала старые | Адегенде эскилери | Oldest first |  |
| `admin.sort.big` | Сначала большие | Адегенде чоңдору | Largest first |  |
| `admin.sort.small` | Сначала маленькие | Адегенде кичинелери | Smallest first |  |
| `admin.sort.az` | По алфавиту А → Я | Алфавит боюнча А → Я | A → Z |  |
| `admin.sort.za` | По алфавиту Я → А | Алфавит боюнча Я → А | Z → A |  |
| `admin.sort.sortTitle` | Сортировка | Иреттөө | Sort |  |
| `admin.sort.filterTitle` | Показать | Көрсөтүү | Show |  |
| `admin.sort.all` | Все | Баары | All |  |
| `admin.sort.withComment` | С комментарием | Комментарийи бар | With comment |  |
| `admin.sort.noComment` | Без комментария | Комментарийи жок | Without comment |  |
| `admin.sort.noMark` | Без отметок | Белгиси жок | No marks |  |
| `admin.sort.reset` | Сбросить сортировку и фильтры | Иреттөөнү жана чыпкаларды тазалоо | Reset sorting and filters |  |
| `admin.sort.live` | Новые отчёты появляются сами | Жаңы отчёттор өзү чыгат | New reports appear automatically |  |
| `admin.page` | ƒ Стр. 40 из 5 | ƒ 5 беттен 40-бет | ƒ Page 40 of 5 | ⚠️ «Стр. 2 из 10» |
| `admin.prev` | ← Назад | ← Артка | ← Back |  |
| `admin.next` | Вперёд → | Алдыга → | Next → |  |
| `admin.usersTable.user` | Пользователь | Колдонуучу | User |  |
| `admin.usersTable.where` | Где работает | Кайда иштейт | Works at |  |
| `admin.usersTable.status` | Статус | Абалы | Status |  |
| `admin.usersTable.reports` | Отчётов | Отчёттор | Reports |  |
| `admin.usersTable.actions` |  |  |  |  |
| `admin.owns` | владеет | ээси | owns |  |
| `admin.usersSearch` | Имя или логин | Аты же логини | Name or login |  |
| `admin.noLog` | Пока пусто | Азырынча бош | Empty for now |  |
| `admin.logTable.when` | Когда | Качан | When |  |
| `admin.logTable.who` | Кто | Ким | Who |  |
| `admin.logTable.what` | Действие | Аракет | Action |  |
| `admin.logTable.target` | Над чем | Эмнеге | Target |  |
| `admin.platformAdmin` | админ | админ | admin |  |

