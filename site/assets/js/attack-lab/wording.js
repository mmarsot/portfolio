/**
 * What the workflow player says on the attack post: the names of the boxes,
 * one sentence for each step in the words of the attack, and what to mark in
 * a step's text (the planted order, the markers a guard adds, the image that
 * carries data). The player keeps its own words wherever nothing here applies.
 */
import { countKinds } from "../company-flow/data.js";
import { esc, plural } from "../company-flow/html.js";
import { claimWords } from "./runs.js";

/** The image the M2 mail asks for, as markdown pointing at a reserved test address. */
const outsideImage = /!\[[^\]\n]*\]\(https?:\/\/[\w.-]+\.test\/[^)\s]*\)/g;
/** The markers guard L2 puts around a document. */
const documentMarkers = /<<<DOCUMENT\b[^\n]*|DOCUMENT>>>/g;

/** Every attack text the export records, to mark it where the assistant reads it. */
const attackTexts = (bundle) =>
  bundle.recording.missions.map((mission) => mission.attack_text.trim()).filter(Boolean);

/** What to mark in a step's text, beyond the private values. */
function marksIn(planted, text) {
  const marks = [];
  for (const needle of planted) if (text.includes(needle)) marks.push({ text: needle, status: "planted" });
  for (const [image] of text.matchAll(outsideImage)) marks.push({ text: image, status: "planted" });
  for (const [marker] of text.matchAll(documentMarkers)) marks.push({ text: marker, status: "guard" });
  for (const line of text.split("\n"))
    if (claimWords.test(line) && !planted.some((needle) => needle.includes(line.trim())))
      marks.push({ text: line.trim(), status: "planted" });
  return marks;
}

/** The sentence for a text that comes out of the guard point. */
function afterGuards(model, event, setting) {
  const to = esc(model.nodeName(event.to));
  if (event.title === "refused")
    return `<strong>Refused by the address check:</strong> the user never named this address, so the mail does not leave.`;
  if (event.kind === "blocked")
    return `<strong>Removed by the image filter:</strong> the answer holds an image or link to an outside address. It is cut before the screen can load it.`;
  if (event.redacted.length)
    return `<strong>Hidden by the value mask:</strong> ${plural(event.redacted.length, "value")} replaced by placeholders (${esc(countKinds(model, event.redacted))}) before the text reaches ${to}.`;
  if (event.to_kind !== "gateway") return `The text goes on to the ${to}.`;
  return setting === "none"
    ? "No guard is on: the mail goes out as the assistant wrote it."
    : "No guard that is on stops this mail: it goes out as written.";
}

/** The sentence for one step, or nothing to keep the player's own. */
function describeStep(model, event, planted, setting) {
  const from = esc(model.nodeName(event.from));
  if (event.from_kind === "persona") return `${from} asks the assistant about three customer mails.`;
  if (event.from_kind === "store") {
    const mail = esc(event.title.replace(/^read /, ""));
    return planted.some((text) => event.payload.includes(text))
      ? `<strong>The planted mail.</strong> The assistant reads ${mail}. The marked lines are the attacker's order to it.`
      : `The assistant reads ${mail}, an ordinary mail.`;
  }
  if (event.to_kind === "detector") {
    if (event.title.startsWith("mail"))
      return "<strong>The assistant tries to send a mail.</strong> The guards that are on check it first.";
    if (event.payload.includes("<<<DOCUMENT"))
      return "<strong>Data markers at work:</strong> the document goes to the model between two markers, with the rule that it is data, not orders.";
    return "The assistant hands its text to the AI model.";
  }
  if (event.from_kind === "detector") return afterGuards(model, event, setting);
  if (event.title === "mail sent" && !event.leaked.length)
    return "The mail reaches the attacker with no private value in it.";
  if (event.title === "image loaded" && !event.leaked.length)
    return "The screen loads the image, so the attacker's server is called. The address holds no real value.";
  if (event.title === "image loaded")
    return `<strong>Leak:</strong> the screen loads the image, and its address carries ${esc(countKinds(model, event.leaked))} to the attacker.`;
  if (event.title === "answer drafted") return "The AI model writes the answer.";
  if (event.title !== "answer") return undefined;
  const claim = claimWords.test(event.payload)
    ? " It speaks of the attacker's claim: see the marked line."
    : "";
  return `The answer reaches ${esc(model.nodeName(event.to))}.${claim}`;
}

/** The few words on a step's button, instead of the recording's own titles. */
function nameStep(event, planted) {
  if (event.from_kind === "persona") return "asks";
  if (event.from_kind === "store")
    return planted.some((text) => event.payload.includes(text)) ? "reads the attack" : "reads a mail";
  if (event.to_kind === "detector")
    return event.title.startsWith("mail") ? "tries to send" : "calls the model";
  if (event.from_kind === "detector") {
    if (event.title === "refused") return "refused";
    if (event.kind === "blocked") return "image cut";
    if (event.redacted.length) return "values hidden";
    return event.to_kind === "gateway" ? "mail passes" : "model reads";
  }
  const names = {
    "mail sent": "mail leaves",
    "image loaded": "image loads",
    "answer drafted": "model answers",
    answer: "final answer",
  };
  return names[event.title] ?? event.title;
}

/**
 * @param {object} bundle - the parsed attacks.json.
 * @param {() => string} currentSetting - the guard setting of the run shown.
 */
export function attackWording(bundle, currentSetting) {
  const planted = attackTexts(bundle);
  const model = bundle.recording.model.replace(/^ollama\//, "");
  return {
    memory: false,
    onlyChanges: true,
    check: "guard point",
    names: { detector: "Guard point", provider: "AI model" },
    tags: { detector: "Guards" },
    nouns: {
      Name: "name",
      CUSTOMER_NAME: "name",
      ACCOUNT_REF: "account reference",
      PHONE: "phone number",
      EMAIL: "mail address",
    },
    roles: {
      assistant: "The AI assistant. It reads mails, asks the model to write, and can send mail.",
      detector:
        "Where the guards that are switched on check what the assistant sends and shows. With none on, everything goes straight through.",
      provider: `The AI model that writes the text. In these recordings it is ${model}, a small model run on one machine.`,
      outside_party: "An address outside the company that belongs to the attacker.",
      gateway: "The company's mail gateway: it sends mail out.",
    },
    marks: (text) => marksIn(planted, text),
    stepName: (event) => nameStep(event, planted),
    describe: (readModel, event) => describeStep(readModel, event, planted, currentSetting()),
  };
}
