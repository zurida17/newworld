# Deployment на GitHub Pages

## Автоматический деплой ✅

Игра автоматически деплоится на GitHub Pages при каждом пуше в `main` ветку через GitHub Actions.

**Адрес игры:** https://zurida17.github.io/newworld/

## Ручное включение GitHub Pages (если не сработает автоматически)

1. Перейдите в **Settings** репозитория: https://github.com/zurida17/newworld/settings/pages
2. В разделе **GitHub Pages** выберите:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/(root)`
3. Нажмите **Save**

Игра будет доступна по адресу: **https://zurida17.github.io/newworld/**

## Проверка статуса деплоя

Перейдите в **Actions** вкладку репо: https://github.com/zurida17/newworld/actions

Там вы увидите статус деплоя всех пушей.

## Как играть

1. Откройте https://zurida17.github.io/newworld/ в браузере
2. Нажмите **"🌐 Создать/Присоединиться"**
3. Первый игрок создает игру и отправляет код
4. Второй игрок присоединяется по коду
5. Игра синхронизируется через P2P WebRTC без сервера!

## Что если Pages не включены?

Пошлите GitHub Pages скрипту:

```bash
cd newworld
git push origin main  # Пушим изменения
```

Обновите страницу репо и зайдите в Settings → Pages.

---

**Статус**: ✅ Код загружен  
**Ветка**: main  
**Последний пуш**: $(git log -1 --pretty=format:%ai)
