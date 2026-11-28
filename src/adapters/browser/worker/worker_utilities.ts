export function startBlobWorker(script: string): Worker {
  const scriptUrl = URL.createObjectURL(new Blob([script], { type: "text/javascript" }));

  try {
    return new Worker(scriptUrl);
  } finally {
    URL.revokeObjectURL(scriptUrl);
  }
}
