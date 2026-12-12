import { Rule34AccountOptions } from "@/adapters/rule34/client/rule34_account_options";

const API_CREDENTIALS_PATTERN = /&api_key=[0-9a-f]*&user_id=[0-9]+/;

export function parseRule34AccountOptions(html: string): Rule34AccountOptions | undefined {
  const root = new DOMParser().parseFromString(html, "text/html");
  const apiCredentialsField = [...root.querySelectorAll("textarea")].find(textarea => API_CREDENTIALS_PATTERN.test(textarea.value));
  const apiCredentials = API_CREDENTIALS_PATTERN.exec(apiCredentialsField?.value ?? "")?.[0];
  const optionsForm = apiCredentialsField?.closest("form");

  if (apiCredentials === undefined || optionsForm === null || optionsForm === undefined) {
    return undefined;
  }
  return { apiCredentials, apiKeyGenerationForm: readApiKeyGenerationForm(optionsForm) };
}

function readApiKeyGenerationForm(optionsForm: HTMLFormElement): URLSearchParams {
  const apiKeyGenerationForm = new URLSearchParams();

  for (const [name, value] of new FormData(optionsForm)) {
    apiKeyGenerationForm.append(name, String(value));
  }
  apiKeyGenerationForm.set("submit", "Save");
  apiKeyGenerationForm.set("generate_api_key", "on");
  return apiKeyGenerationForm;
}
