import { sample } from "./questions.mjs";

const byId = id => document.getElementById(id);
const responses = [];
const score = () => responses.filter((choice, i) => choice === sample[i].answer).length;
const next = byId("next");
function showQuestion() {
  const index = responses.length;
  const row = sample[index];
  byId("position").textContent = "Question " + (index + 1) + " of " + sample.length;
  byId("points").textContent = score() + " correct";
  byId("progress").value = index;
  byId("question").textContent = row.question;
  byId("feedback").textContent = "";
  next.hidden = true;
  const choices = row.options.map((option, i) => {
    const button = document.createElement("button");
    button.textContent = option;
    button.onclick = () => {
      if (responses.length !== index) return;
      responses.push(i);
      for (const choice of choices) choice.disabled = true;
      choices[row.answer].className = "good";
      if (i !== row.answer) button.className = "bad";
      const feedback = i === row.answer ? "Correct. " : "Correct answer: " + row.options[row.answer] + ". ";
      byId("feedback").textContent = feedback + row.explanation;
      byId("points").textContent = score() + " correct";
      byId("progress").value = responses.length;
      next.textContent = responses.length === sample.length ? "See result" : "Next question";
      next.hidden = false;
      next.focus();
    };
    return button;
  });
  byId("answers").replaceChildren(...choices);
}

next.onclick = () => {
  if (next.hidden) return;
  if (responses.length < sample.length) {
    showQuestion();
    byId("question").focus();
    return;
  }
  next.hidden = true;
  byId("practice").hidden = true;
  byId("results").hidden = false;
  byId("score").textContent = "You scored " + score() + " / " + sample.length;
  byId("review").replaceChildren(...sample.map((row, i) => {
    const item = document.createElement("li");
    const choice = document.createElement("p");
    const selected = responses[i];
    choice.textContent = "You chose " + row.options[selected] + (selected === row.answer
      ? " (correct)." : ". Correct answer: " + row.options[row.answer] + ".");
    const title = document.createElement("strong");
    title.textContent = row.question;
    item.append(title, choice, row.explanation);
    return item;
  }));
  byId("score").focus();
};
byId("again").onclick = () => {
  responses.length = 0;
  byId("results").hidden = true;
  byId("review").replaceChildren();
  byId("practice").hidden = false;
  showQuestion();
  byId("question").focus();
};
showQuestion();
