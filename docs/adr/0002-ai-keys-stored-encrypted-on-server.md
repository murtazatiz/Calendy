# AI keys are stored encrypted on the server

Each user's AI key is kept on our server, encrypted, so it works on every phone and laptop they sign in on. In exchange we hold a secret worth stealing, so the key is encrypted at rest, never shown again after saving, and never written to logs.

## Considered options

- **Key kept only on the device where it was entered**: the safest option, rejected because the user would have to re-enter it on every device.
