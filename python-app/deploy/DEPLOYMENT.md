# Deploy the Python application at app.civilisation.one

This application requires a continuously running Python/ASGI process. GitHub
stores and tests the source code, but GitHub Pages and ordinary FTP storage do
not run FastAPI, SQLite, or the MirrorME API.

## Current service records

Keep these one.com records. They expose file-transfer and shell endpoints; they
do not publish the web application.

| Type | Host | Target or value | Purpose |
| --- | --- | --- | --- |
| CNAME | `ftp` | `ftp.ci8kq5urq.service.one` | FTP endpoint |
| CNAME | `sftp` | `ssh.ci8kq5urq.service.one` | SFTP endpoint |
| CNAME | `ssh` | `ssh.ci8kq5urq.service.one` | SSH endpoint |
| TXT | `app` | `autonoma-verif` | External-service verification only |

Never commit FTP, SSH, one.com, or model-provider passwords to this repository.

## Required hosting

Use either:

1. a one.com VPS with Docker and Nginx; or
2. another Python-capable container host.

On a VPS, clone the repository and run:

```bash
cd WEBSITE/python-app
cp .env.example .env
docker compose up --build -d
curl --fail http://127.0.0.1:8000/healthz
```

Set secrets only in the server-side `.env` file or the hosting provider's secret
manager. For HTTPS deployments, set `C1_COOKIE_SECURE=true`.

Install the supplied Nginx server block, confirm that it proxies to port 8000,
then obtain a TLS certificate for `app.civilisation.one`.

## DNS record for the application

Create the record only after the host supplies its public address:

| Hosting output | one.com DNS record |
| --- | --- |
| Public IPv4 address | `A` record: host `app` -> `<VPS_IPV4>` |
| Public IPv6 address | `AAAA` record: host `app` -> `<VPS_IPV6>` |
| Provider hostname | `CNAME` record: host `app` -> `<PROVIDER_HOSTNAME>` |

A DNS name cannot have a CNAME and other records at the same name. Therefore,
if the deployment requires a CNAME for `app`, remove the `app` TXT verification
record only after the service that issued it confirms verification is complete.
An A or AAAA record can coexist with TXT.

DNS maps a name to the host. It does not upload the code, start the container,
configure HTTPS, or create application secrets.

## Verification

After DNS propagation and TLS setup, run:

```bash
curl --fail --show-error https://app.civilisation.one/healthz
curl --fail --show-error --head https://app.civilisation.one/
```

Then manually verify the complete flow:

1. open `/login`;
2. complete MirrorME onboarding and consent;
3. submit a Router request;
4. inspect the audit receipt;
5. export the audit ledger;
6. test session ending and memory deletion.

