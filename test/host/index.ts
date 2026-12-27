/** Entry point that VS Code loads. Runs the suite the scenario asks for. */
import * as path from "node:path";
import Mocha from "mocha";

export async function run(): Promise<void> {
  const suite = process.env.HAPROXY_HOST_SUITE;
  if (!suite) {
    throw new Error("HAPROXY_HOST_SUITE is not set");
  }
  const mocha = new Mocha({
    ui: "bdd",
    timeout: Number(process.env.HAPROXY_HOST_TIMEOUT ?? 60000),
  });
  mocha.addFile(path.join(__dirname, `${suite}.test.js`));
  await new Promise<void>((resolve, reject) => {
    mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(`${failures} host test(s) failed`));
      } else {
        resolve();
      }
    });
  });
}
