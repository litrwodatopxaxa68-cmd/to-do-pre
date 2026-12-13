let items = [
  "Сделать проектную работу",
  "Полить цветы",
  "Пройти туториал по Реакту",
  "Сделать фронт для своего проекта",
  "Прогуляться по улице в солнечный день",
  "Помыть посуду",
];

const listElement = document.querySelector(".to-do__list");
const formElement = document.querySelector(".to-do__form");
const inputElement = document.querySelector(".to-do__input");
const template = document.getElementById("to-do__item-template");
const storageKey = "tasks";
const storageNotice = document.createElement("p");
storageNotice.setAttribute("role", "status");
storageNotice.hidden = true;
formElement.after(storageNotice);

function showStorageNotice(message) {
  storageNotice.hidden = false;
  storageNotice.textContent = message;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === null) return items;

    const tasks = JSON.parse(saved);
    if (Array.isArray(tasks) && tasks.every(
      (task) => typeof task === "string" && task.trim().length > 0
    )) {
      return tasks;
    }
    showStorageNotice("Не удалось прочитать список. Показаны начальные задачи.");
  } catch {
    showStorageNotice("Сохранённые задачи недоступны. Показан начальный список.");
  }
  return items;
}

function getTasksFromDOM() {
  const itemsNamesElements = listElement.querySelectorAll(".to-do__item-text");
  return Array.from(itemsNamesElements, (element) => element.textContent);
}

function saveTasks(tasks) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
    storageNotice.hidden = true;
  } catch {
    showStorageNotice("Не удалось сохранить изменения. Они видны до перезагрузки.");
  }
}

function syncTasks() {
  items = getTasksFromDOM();
  saveTasks(items);
}

function pastePlainText(event) {
  event.preventDefault();
  const selection = window.getSelection();
  if (!selection.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (!event.currentTarget.contains(range.commonAncestorContainer)) return;
  const text = event.clipboardData.getData("text/plain").replace(/[\r\n]+/g, " ");
  const node = document.createTextNode(text);
  range.deleteContents();
  range.insertNode(node);
  selection.collapse(node, node.length);
}

function enableEditing(textElement, editButton) {
  let previousText = textElement.textContent;
  editButton.addEventListener("click", () => {
    previousText = textElement.textContent;
    textElement.setAttribute("contenteditable", "true");
    textElement.focus();
  });
  textElement.addEventListener("paste", pastePlainText);
  textElement.addEventListener("drop", (event) => event.preventDefault());
  textElement.addEventListener("keydown", (event) => {
    if (event.isComposing || event.key !== "Enter") return;
    event.preventDefault();
    textElement.blur();
  });
  textElement.addEventListener("blur", () => {
    textElement.setAttribute("contenteditable", "false");
    textElement.textContent = textElement.textContent.trim() || previousText;
    syncTasks();
  });
}

function createItem(item) {
  const clone = template.content.querySelector(".to-do__item").cloneNode(true);
  const textElement = clone.querySelector(".to-do__item-text");
  const deleteButton = clone.querySelector(".to-do__item-button_type_delete");
  const duplicateButton = clone.querySelector(".to-do__item-button_type_duplicate");
  const editButton = clone.querySelector(".to-do__item-button_type_edit");

  textElement.textContent = item;
  deleteButton.addEventListener("click", () => {
    clone.remove();
    syncTasks();
  });
  duplicateButton.addEventListener("click", () => {
    const itemName = textElement.textContent;
    const newItem = createItem(itemName);
    listElement.prepend(newItem);
    syncTasks();
  });
  enableEditing(textElement, editButton);
  return clone;
}

function handleSubmit(event) {
  event.preventDefault();
  const item = inputElement.value.trim();
  if (!item) {
    inputElement.focus();
    return;
  }
  listElement.prepend(createItem(item));
  syncTasks();
  inputElement.value = "";
  inputElement.focus();
}

items = loadTasks();
items.forEach((item) => listElement.append(createItem(item)));
formElement.addEventListener("submit", handleSubmit);
