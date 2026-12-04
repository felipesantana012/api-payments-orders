function writeLog(level, event, fields = {}) {
  const record = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...fields,
  };
  const line = JSON.stringify(record);

  if (level === "error") {
    console.error(line);
    return;
  }

  console.log(line);
}

const logger = {
  info(event, fields) {
    writeLog("info", event, fields);
  },
  error(event, fields) {
    writeLog("error", event, fields);
  },
};

module.exports = { logger };
