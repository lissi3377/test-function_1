const letters = ["А", "Б", "В", "Г", "Д"];
const toTex = (value) => String(value)
  .replaceAll("₀", "_{0}")
  .replaceAll("₁", "_{1}")
  .replaceAll("₂", "_{2}")
  .replaceAll("₃", "_{3}")
  .replaceAll("₄", "_{4}")
  .replaceAll("₅", "_{5}")
  .replaceAll("₆", "_{6}")
  .replaceAll("₇", "_{7}")
  .replaceAll("₈", "_{8}")
  .replaceAll("₉", "_{9}")
  .replaceAll("⁰", "^{0}")
  .replaceAll("¹", "^{1}")
  .replaceAll("²", "^{2}")
  .replaceAll("³", "^{3}")
  .replaceAll("⁴", "^{4}")
  .replaceAll("⁵", "^{5}")
  .replaceAll("⁶", "^{6}")
  .replaceAll("⁷", "^{7}")
  .replaceAll("⁸", "^{8}")
  .replaceAll("⁹", "^{9}")
  .replaceAll("−", "-")
  .replaceAll("·", "\\cdot ")
  .replaceAll("×", "\\times ")
  .replaceAll("≤", "\\le ")
  .replaceAll("≥", "\\ge ")
  .replaceAll("≠", "\\ne ")
  .replaceAll("±", "\\pm ")
  .replace(/(\d),(\d)/g, "$1{,}$2");
const m = (value) => `<span class="math">\\(${toTex(value)}\\)</span>`;
const frac = (top, bottom) => `\\frac{${top}}{${bottom}}`;
const sqrt = (value) => `\\sqrt{${value}}`;
const root = (degree, value) => `\\sqrt[${degree}]{${value}}`;
const system = (...rows) => `\\left\\{\\begin{aligned}${rows.join("\\\\")}\\end{aligned}\\right.`;
const formatAnswer = (value) => {
  const text = String(value);
  if (text.includes('class="math"')) return text;
  return /^[+\-−]?\d+(?:[,.]\d+)?$/.test(text.trim()) ? m(text) : text;
};

const questions = window.buildFunctionQuestions({ m, frac, sqrt, root, system });

const state = {
  current: 0,
  answers: Array(questions.length).fill(null),
  checked: Array(questions.length).fill(false),
  submitted: false,
  result: null
};

const storageKey = "functions-graphs-test-v1";
const elements = {
  card: document.querySelector("#questionCard"),
  grid: document.querySelector("#questionGrid"),
  progressText: document.querySelector("#progressText"),
  progressBar: document.querySelector("#progressBar"),
  prev: document.querySelector("#prevButton"),
  next: document.querySelector("#nextButton"),
  finish: document.querySelector("#finishTopButton"),
  reset: document.querySelector("#resetButton"),
  mobilePosition: document.querySelector("#mobilePosition"),
  resultPanel: document.querySelector("#resultPanel"),
  resultTemplate: document.querySelector("#resultTemplate"),
  theme: document.querySelector("#themeButton"),
  confirmOverlay: document.querySelector("#confirmOverlay"),
  confirmTitle: document.querySelector("#confirmTitle"),
  confirmMessage: document.querySelector("#confirmMessage"),
  confirmAccept: document.querySelector("#confirmAcceptButton"),
  confirmCancel: document.querySelector("#confirmCancelButton")
};

let confirmationResolve = null;
let confirmationReturnFocus = null;

function closeConfirmation(accepted) {
  if (elements.confirmOverlay.hidden) return;
  elements.confirmOverlay.hidden = true;
  document.body.classList.remove("confirm-open");
  const resolve = confirmationResolve;
  confirmationResolve = null;
  resolve?.(accepted);
  confirmationReturnFocus?.focus();
  confirmationReturnFocus = null;
}

function requestConfirmation({ title, message, actionLabel }) {
  if (!elements.confirmOverlay.hidden) return Promise.resolve(false);
  confirmationReturnFocus = document.activeElement;
  elements.confirmTitle.textContent = title;
  elements.confirmMessage.textContent = message;
  elements.confirmAccept.textContent = actionLabel;
  elements.confirmOverlay.hidden = false;
  document.body.classList.add("confirm-open");
  elements.confirmCancel.focus();
  return new Promise((resolve) => {
    confirmationResolve = resolve;
  });
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify({
    current: state.current,
    answers: state.answers,
    checked: state.checked,
    submitted: state.submitted,
    result: state.result
  }));
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.answers) || saved.answers.length !== questions.length) return;
    state.current = Math.max(0, Math.min(questions.length - 1, saved.current || 0));
    state.answers = saved.answers;
    state.checked = Array.isArray(saved.checked) && saved.checked.length === questions.length
      ? saved.checked
      : Array(questions.length).fill(false);
    state.submitted = Boolean(saved.submitted);
    state.result = saved.result || null;
  } catch {
    localStorage.removeItem(storageKey);
  }
}

function isAnswered(index) {
  const question = questions[index];
  const answer = state.answers[index];
  if (question.type === "single") return Number.isInteger(answer);
  if (question.type === "multi") return Array.isArray(answer) && answer.length > 0;
  if (question.type === "match") return Array.isArray(answer) && answer.some((item) => item !== null && item !== "");
  return typeof answer === "string" && answer.trim().length > 0;
}

function isComplete(index) {
  const question = questions[index];
  const answer = state.answers[index];
  if (question.type === "match") return Array.isArray(answer) && answer.length === 4 && answer.every((item) => item !== null && item !== "");
  return isAnswered(index);
}

function normalize(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replaceAll("−", "-")
    .replaceAll(",", ".")
    .replaceAll("³", "^3")
    .replaceAll("²", "^2")
    .replace(/[·×\s]/g, "")
    .replace(/^\+/, "");
}

function openIsCorrect(question, answer) {
  const normalized = normalize(answer);
  return question.answers.some((accepted) => normalize(accepted) === normalized);
}

function hasMatchValue(value) {
  return value !== null && value !== "" && value !== undefined;
}

function getQuestionScore(index) {
  const question = questions[index];
  const answer = state.answers[index];
  if (question.type === "single") return answer === question.correct ? 1 : 0;
  if (question.type === "multi") {
    if (!Array.isArray(answer)) return 0;
    const selected = [...answer].sort((a, b) => a - b);
    const correct = [...question.correct].sort((a, b) => a - b);
    return selected.length === correct.length && selected.every((value, i) => value === correct[i]) ? 1 : 0;
  }
  if (question.type === "open") return openIsCorrect(question, answer || "") ? 1 : 0;
  if (!Array.isArray(answer)) return 0;
  return question.correct.reduce((score, correct, row) => score + (hasMatchValue(answer[row]) && Number(answer[row]) === correct ? 1 : 0), 0);
}

function getMaxScore(question) {
  return question.type === "match" ? 4 : 1;
}

function renderGrid() {
  elements.grid.innerHTML = questions.map((_, index) => {
    const classes = ["grid-button"];
    if (state.checked[index]) classes.push("answered");
    if (index === state.current) classes.push("current");
    if (state.submitted) classes.push(getQuestionScore(index) === getMaxScore(questions[index]) ? "correct" : "incorrect");
    return `<button class="${classes.join(" ")}" type="button" data-index="${index}" aria-label="Завдання ${index + 1}">${index + 1}</button>`;
  }).join("");

  elements.grid.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => goTo(Number(button.dataset.index)));
  });
}

function renderSingle(question, index) {
  const answer = state.answers[index];
  const reviewed = state.submitted || state.checked[index];
  return `<div class="options">
    ${question.options.map((option, optionIndex) => {
      const classes = ["option"];
      if (answer === optionIndex) classes.push("selected");
      if (reviewed && optionIndex === question.correct) classes.push("correct");
      if (reviewed && answer === optionIndex && answer !== question.correct) classes.push("wrong");
      return `<label class="${classes.join(" ")}">
        <input type="radio" name="question-${index}" value="${optionIndex}" ${answer === optionIndex ? "checked" : ""} ${state.submitted ? "disabled" : ""}>
        <span class="option-letter">${letters[optionIndex]}</span>
        <span class="option-text">${formatAnswer(option)}</span>
      </label>`;
    }).join("")}
  </div>`;
}

function renderMulti(question, index) {
  const answer = Array.isArray(state.answers[index]) ? state.answers[index] : [];
  const reviewed = state.submitted || state.checked[index];
  return `<div class="options">
    ${question.options.map((option, optionIndex) => {
      const selected = answer.includes(optionIndex);
      const isCorrect = question.correct.includes(optionIndex);
      const classes = ["option"];
      if (selected) classes.push("selected");
      if (reviewed && isCorrect) classes.push("correct");
      if (reviewed && selected && !isCorrect) classes.push("wrong");
      return `<label class="${classes.join(" ")}">
        <input type="checkbox" name="question-${index}" value="${optionIndex}" ${selected ? "checked" : ""} ${state.submitted ? "disabled" : ""}>
        <span class="option-letter">${letters[optionIndex]}</span>
        <span class="option-text">${formatAnswer(option)}</span>
      </label>`;
    }).join("")}
  </div>`;
}

function renderMatch(question, index) {
  const answer = Array.isArray(state.answers[index]) ? state.answers[index] : [null, null, null, null];
  const reviewed = state.submitted || state.checked[index];
  return `
    <div class="answer-key">${question.choices.map((choice, choiceIndex) => `<span><b class="answer-key-letter">${letters[choiceIndex]}</b><span class="answer-key-value">${formatAnswer(choice)}</span></span>`).join("")}</div>
    <div class="match-list">
      ${question.items.map((item, row) => {
        const value = answer[row];
        const classes = ["match-row"];
        if (reviewed) classes.push(hasMatchValue(value) && Number(value) === question.correct[row] ? "correct" : "incorrect");
        return `<div class="${classes.join(" ")}">
          <span class="match-number">${row + 1}</span>
          <span>${item}</span>
          <select data-row="${row}" aria-label="Відповідь до виразу ${row + 1}" ${state.submitted ? "disabled" : ""}>
            <option value="">Оберіть відповідь</option>
            ${question.choices.map((_, choiceIndex) => `<option value="${choiceIndex}" ${hasMatchValue(value) && Number(value) === choiceIndex ? "selected" : ""}>${letters[choiceIndex]}</option>`).join("")}
          </select>
        </div>`;
      }).join("")}
    </div>`;
}

function renderOpen(question, index) {
  const answer = state.answers[index] || "";
  const reviewed = state.submitted || state.checked[index];
  const statusClass = reviewed ? (openIsCorrect(question, answer) ? "correct" : "incorrect") : "";
  return `<div class="open-answer">
    <label for="open-answer-${index}">Ваша відповідь</label>
    <input class="${statusClass}" id="open-answer-${index}" type="text" value="${escapeAttribute(answer)}" placeholder="${question.placeholder}" ${state.submitted ? "disabled" : ""} autocomplete="off">
    <p class="open-hint">Дотримуйся формату відповіді, наведеного в підказці.</p>
  </div>`;
}

function escapeAttribute(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

let mathTypesetQueue = Promise.resolve();

function clearTypesetMath(container) {
  if (window.MathJax?.typesetClear) {
    window.MathJax.typesetClear([container]);
  }
}

function scheduleMathTypeset() {
  if (!window.MathJax?.typesetPromise) return;
  requestAnimationFrame(() => {
    mathTypesetQueue = mathTypesetQueue
      .then(() => window.MathJax.typesetPromise([elements.card, elements.resultPanel]))
      .catch(() => {});
  });
}

function prepareSourceMath(container) {
  container.querySelectorAll(".lazy-math").forEach((element) => {
    element.className = "math";
    element.textContent = `\\(${element.textContent.trim()}\\)`;
  });
}

function renderFeedback(question, index) {
  if (!state.submitted && !state.checked[index]) return "";
  const score = getQuestionScore(index);
  const max = getMaxScore(question);
  const correct = score === max;
  const answerLine = question.type === "open" ? `<br>Правильна відповідь: <strong>${formatAnswer(question.displayAnswer)}</strong>` : "";
  return `<div class="feedback${correct ? "" : " incorrect"}">
    <strong>${correct ? "Правильно!" : `Нараховано ${score} із ${max} балів`}</strong>
    ${question.explanation}${answerLine}
  </div>`;
}

function bindQuestionEvents(question, index) {
  if (state.submitted) return;

  if (question.type === "single") {
    elements.card.querySelectorAll('input[type="radio"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.answers[index] = Number(input.value);
        state.checked[index] = false;
        saveState();
        render();
      });
    });
  }

  if (question.type === "multi") {
    elements.card.querySelectorAll('input[type="checkbox"]').forEach((input) => {
      input.addEventListener("change", () => {
        const current = Array.isArray(state.answers[index]) ? [...state.answers[index]] : [];
        const value = Number(input.value);
        state.answers[index] = input.checked
          ? [...new Set([...current, value])].sort((a, b) => a - b)
          : current.filter((item) => item !== value);
        state.checked[index] = false;
        saveState();
        render();
      });
    });
  }

  if (question.type === "match") {
    elements.card.querySelectorAll("select").forEach((select) => {
      select.addEventListener("change", () => {
        const answer = Array.isArray(state.answers[index]) ? [...state.answers[index]] : [null, null, null, null];
        answer[Number(select.dataset.row)] = select.value === "" ? null : Number(select.value);
        state.answers[index] = answer;
        const wasChecked = state.checked[index];
        state.checked[index] = false;
        saveState();
        if (wasChecked) render();
        else {
          renderProgress();
          renderGrid();
          updateCheckButton();
        }
      });
    });
  }

  if (question.type === "open") {
    const input = elements.card.querySelector("input");
    input.addEventListener("input", () => {
      state.answers[index] = input.value;
      if (state.checked[index]) {
        state.checked[index] = false;
        input.classList.remove("correct", "incorrect");
        elements.card.querySelector(".feedback")?.remove();
        const button = elements.card.querySelector("#checkAnswerButton");
        if (button) button.textContent = "Перевірити відповідь";
      }
      saveState();
      renderProgress();
      renderGrid();
      updateCheckButton();
    });
  }

  const checkButton = elements.card.querySelector("#checkAnswerButton");
  if (checkButton) {
    checkButton.addEventListener("click", () => {
      state.checked[index] = true;
      saveState();
      render();
    });
  }
}

function updateCheckButton() {
  const button = elements.card.querySelector("#checkAnswerButton");
  if (button) button.disabled = !isComplete(state.current);
}

function renderQuestion() {
  const question = questions[state.current];
  const body = question.type === "single"
    ? renderSingle(question, state.current)
    : question.type === "multi"
      ? renderMulti(question, state.current)
    : question.type === "match"
      ? renderMatch(question, state.current)
      : renderOpen(question, state.current);

  clearTypesetMath(elements.card);
  elements.card.innerHTML = `
    <div class="question-head">
      <span class="question-kicker">Завдання ${state.current + 1} із ${questions.length}</span>
      <span class="question-points">${getMaxScore(question)} ${getMaxScore(question) === 1 ? "бал" : "бали"}</span>
    </div>
    <h2 class="question-title">${question.text}</h2>
    ${question.figure || ""}
    ${body}
    ${state.submitted ? "" : `<div class="check-row"><button class="button button-check" id="checkAnswerButton" type="button" ${isComplete(state.current) ? "" : "disabled"}>${state.checked[state.current] ? "Перевірити ще раз" : "Перевірити відповідь"}</button></div>`}
    ${renderFeedback(question, state.current)}
  `;
  prepareSourceMath(elements.card);

  bindQuestionEvents(question, state.current);
  elements.prev.disabled = state.current === 0;
  elements.next.innerHTML = state.current === questions.length - 1 && !state.submitted
    ? "Завершити тест"
    : `Далі <span aria-hidden="true">→</span>`;
  elements.mobilePosition.textContent = `${state.current + 1} / ${questions.length}`;
}

function renderProgress() {
  const checked = questions.reduce((total, _, index) => total + (state.checked[index] ? 1 : 0), 0);
  elements.progressText.textContent = `${checked} із ${questions.length}`;
  elements.progressBar.style.width = `${checked / questions.length * 100}%`;
}

function renderResult() {
  if (!state.submitted || !state.result) {
    elements.resultPanel.hidden = true;
    return;
  }

  const fragment = elements.resultTemplate.content.cloneNode(true);
  const percent = Math.round(state.result.score / state.result.max * 100);
  const heading = percent >= 90 ? "Блискучий результат!" : percent >= 70 ? "Дуже впевнено!" : percent >= 50 ? "Хороша основа" : "Є над чим попрацювати";
  const copy = percent >= 70
    ? "Ти добре володієш властивостями функцій і читаєш графіки. Переглянь кілька неточностей — і тема буде закрита на відмінно."
    : "Переглянь пояснення до помилок, повтори властивості основних функцій і спробуй ще раз.";

  fragment.querySelector(".score-number strong").textContent = state.result.score;
  fragment.querySelector(".score-number span").textContent = `із ${state.result.max}`;
  fragment.querySelector(".result-copy h2").textContent = heading;
  fragment.querySelector(".result-copy > p:not(.eyebrow)").textContent = `${percent}% правильних балів. ${copy}`;
  fragment.querySelector(".score-ring-value").style.strokeDashoffset = `${314.16 * (1 - percent / 100)}`;
  fragment.querySelector(".review-button").addEventListener("click", () => {
    const firstWrong = questions.findIndex((question, index) => getQuestionScore(index) < getMaxScore(question));
    goTo(firstWrong === -1 ? 0 : firstWrong);
    document.querySelector(".workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  fragment.querySelector(".retry-button").addEventListener("click", resetTest);
  clearTypesetMath(elements.resultPanel);
  elements.resultPanel.replaceChildren(fragment);
  elements.resultPanel.hidden = false;
}

function render() {
  renderProgress();
  renderGrid();
  renderQuestion();
  renderResult();
  elements.finish.textContent = state.submitted ? "Результат" : "Завершити";
  scheduleMathTypeset();
}

function goTo(index) {
  state.current = Math.max(0, Math.min(questions.length - 1, index));
  saveState();
  render();
}

async function finishTest() {
  if (state.submitted) {
    elements.resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const incomplete = questions.filter((_, index) => !isComplete(index)).length;
  if (incomplete) {
    const accepted = await requestConfirmation({
      title: "Завершити тест?",
      message: `Без повної відповіді залишилося: ${incomplete}. Завершити тест однаково?`,
      actionLabel: "Завершити"
    });
    if (!accepted) return;
  }

  const score = questions.reduce((total, _, index) => total + getQuestionScore(index), 0);
  const max = questions.reduce((total, question) => total + getMaxScore(question), 0);
  state.submitted = true;
  state.result = { score, max };
  saveState();
  render();
  elements.resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function resetTest() {
  const accepted = await requestConfirmation({
    title: "Почати тест заново?",
    message: "Усі збережені відповіді та результати буде стерто.",
    actionLabel: "Почати заново"
  });
  if (!accepted) return;
  state.current = 0;
  state.answers = Array(questions.length).fill(null);
  state.checked = Array(questions.length).fill(false);
  state.submitted = false;
  state.result = null;
  saveState();
  render();
  document.querySelector(".workspace").scrollIntoView({ behavior: "smooth", block: "start" });
}

elements.prev.addEventListener("click", () => goTo(state.current - 1));
elements.next.addEventListener("click", () => {
  if (state.current === questions.length - 1 && !state.submitted) finishTest();
  else goTo(state.current + 1);
});
elements.finish.addEventListener("click", finishTest);
elements.reset.addEventListener("click", resetTest);
elements.confirmAccept.addEventListener("click", () => closeConfirmation(true));
elements.confirmCancel.addEventListener("click", () => closeConfirmation(false));
elements.confirmOverlay.addEventListener("click", (event) => {
  if (event.target === elements.confirmOverlay) closeConfirmation(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.confirmOverlay.hidden) closeConfirmation(false);
});
elements.theme.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme === "dark";
  document.documentElement.dataset.theme = dark ? "light" : "dark";
  localStorage.setItem("functions-theme", dark ? "light" : "dark");
});
document.querySelector(".brand").addEventListener("click", (event) => {
  event.preventDefault();
  goTo(0);
  document.querySelector(".workspace").scrollIntoView({ behavior: "smooth" });
});

document.documentElement.dataset.theme = localStorage.getItem("functions-theme")
  || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

loadState();
render();
