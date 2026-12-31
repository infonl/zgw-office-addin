# zgw-office-addin

![Version: 0.0.97](https://img.shields.io/badge/Version-0.0.97-informational?style=flat-square) ![Type: application](https://img.shields.io/badge/Type-application-informational?style=flat-square) ![AppVersion: 0.2.0](https://img.shields.io/badge/AppVersion-0.2.0-informational?style=flat-square)

A Helm chart for deploying the zgw-office-addin (frontend and backend)

## Usage

Make sure you have helm installed.

If you had already added this repo earlier, run `helm repo update` to retrieve
the latest versions of the packages

Now add the ZAC repo:
```
helm repo add zac https://infonl.github.io/zgw-office-addin
```

And install zac:
```
helm install my-release zac/office-add-in
```

## Changes to the helm chart

The Github workflow will perform helm-linting and will bump the version if needed. This `README.md` file is generated automatically as well.

## Values

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| backend.affinity | object | `{}` | Affinity rules for the backend deployment |
| backend.existingSecret | string | `""` | Name of an existing Secret with the ZGW API secret and the MSAL client secret. When empty, the chart creates a Secret from zgwApis.secret and msalSecret. |
| backend.existingSecretKeys | object | `{"jwtSecret":"jwt-secret","msalSecret":"msal-secret"}` | Keys in the Secret (existing or created by the chart) for each secret |
| backend.image.pullPolicy | string | `"IfNotPresent"` |  |
| backend.image.repository | string | `"ghcr.io/infonl/zgw-office-addin-backend"` |  |
| backend.image.tag | string | `"0.12.0@sha256:886c4616c7cb88769013c8b96d72fbde8b6db6c8947e49e83cd2d2d538175bca"` |  |
| backend.imagePullSecrets | list | `[]` | Image pull secrets for the backend deployment |
| backend.msalSecret | string | `""` | Client secret for MSAL authentication towards Azure AD. Ignored when existingSecret is set. |
| backend.nodeSelector | object | `{}` | Node selector for the backend deployment |
| backend.podAnnotations | object | `{}` | Pod annotations for the backend deployment |
| backend.podLabels | object | `{}` | Extra pod labels for the backend pod (merged over common.podLabels) |
| backend.podSecurityContext | object | `{"fsGroup":10001,"seccompProfile":{"type":"RuntimeDefault"}}` | Pod security context for the backend deployment |
| backend.resources | object | `{"limits":{"cpu":"500m","memory":"256Mi"},"requests":{"cpu":"100m","memory":"128Mi"}}` | Resource limits and requests for the backend container |
| backend.securityContext | object | `{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]},"readOnlyRootFilesystem":true,"runAsGroup":10001,"runAsNonRoot":true,"runAsUser":10001}` | Security context for the backend container |
| backend.service.port | int | `3003` |  |
| backend.service.type | string | `"ClusterIP"` |  |
| backend.tolerations | list | `[]` | Tolerations for the backend deployment |
| backend.topologySpreadConstraints | list | `[{"labelSelector":{"matchLabels":{"app.kubernetes.io/instance":"RELEASE-NAME","app.kubernetes.io/name":"backend"}},"maxSkew":1,"topologyKey":"kubernetes.io/hostname","whenUnsatisfiable":"DoNotSchedule"}]` | Topology spread constraints for the backend deployment app.kubernetes.io/instance will be dynamically set to the Helm release name at deployment time. |
| backend.zgwApis | object | `{"secret":"","url":"http://localhost:8020"}` | ZGW API configuration for integration with the ZGW APIs provider (OpenZaak) |
| backend.zgwApis.secret | string | `""` | Secret that signs the backend's ZGW API tokens. Ignored when existingSecret is set. |
| common.appEnv | string | `"production"` | Application environment, where production and local have special meaning. Other values will be used as-is in the add-in manifest and can be used to differentiate between different non-production environments (e.g. Acc, Test) |
| common.frontendUrl | string | `"https://localhost:3000"` | The frontend public URL where the manifest files and static js file are served. Must use https, Office does not load add-ins over http. |
| common.msalApplicationIdUri | string | `""` | Application ID URI of the Office Add-in application (e.g. `api://addin.example.com/<client ID>`). The backend accepts tokens with this audience next to the bare client ID. When empty, only the client ID is accepted. |
| common.msalClientId | string | `""` | MS Azure Client ID assigned to the Office Add-in application |
| common.msalTenantId | string | `""` | MS Azure Tenant ID of the Organization |
| common.podLabels | object | `{}` | Extra pod labels applied to BOTH the frontend and backend pods. Useful for observability: set e.g. `app` / `service_name` so the pods are attributed to the add-in instead of the Helm release name in Grafana/Loki. |
| frontend.affinity | object | `{}` | Affinity rules for the frontend deployment |
| frontend.enableHttps | bool | `false` | If enabled nginx will also listen on port 443. You will need to volume map a key and certificate valid for your frontendUrl |
| frontend.frameAncestors | string | `"https://*.officeapps.live.com https://*.office.com https://*.office365.com https://*.cloud.microsoft https://*.sharepoint.com"` | Hosts besides the add-in itself that may frame the add-in pages, as a space-separated CSP frame-ancestors source list. Defaults to the Office hosts; only change this when Office loads the add-in from a host that is not covered |
| frontend.image.pullPolicy | string | `"IfNotPresent"` |  |
| frontend.image.repository | string | `"ghcr.io/infonl/zgw-office-addin-frontend"` |  |
| frontend.image.tag | string | `"0.12.0@sha256:11fa2df3546def1fcfec0704d6ed55009ea0c8dcca49a7b6e848936ed9d93584"` |  |
| frontend.imagePullSecrets | list | `[]` | Image pull secrets for the frontend deployment |
| frontend.maxBodySize | string | `"80M"` | Maximum request body size for uploads, in nginx notation (e.g. 80M). Applies to both the frontend proxy and the backend; documents are sent base64-encoded, so allow about 4/3 of the largest file size |
| frontend.nodeSelector | object | `{}` | Node selector for the frontend deployment |
| frontend.podAnnotations | object | `{}` | Pod annotations for the frontend deployment |
| frontend.podLabels | object | `{}` | Extra pod labels for the frontend pod (merged over common.podLabels) |
| frontend.podSecurityContext | object | `{"fsGroup":10001,"seccompProfile":{"type":"RuntimeDefault"}}` | Pod security context for the frontend deployment |
| frontend.resources | object | `{"limits":{"cpu":"250m","memory":"128Mi"},"requests":{"cpu":"50m","memory":"64Mi"}}` | Resource limits and requests for the frontend container |
| frontend.securityContext | object | `{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]},"readOnlyRootFilesystem":true,"runAsGroup":10001,"runAsNonRoot":true,"runAsUser":10001}` | Security context for the frontend container |
| frontend.service.port | int | `80` |  |
| frontend.service.type | string | `"ClusterIP"` |  |
| frontend.tolerations | list | `[]` | Tolerations for the frontend deployment |
| frontend.topologySpreadConstraints | list | `[{"labelSelector":{"matchLabels":{"app.kubernetes.io/instance":"RELEASE-NAME","app.kubernetes.io/name":"frontend"}},"maxSkew":1,"topologyKey":"kubernetes.io/hostname","whenUnsatisfiable":"DoNotSchedule"}]` | Topology spread constraints for the frontend deployment. app.kubernetes.io/instance will be dynamically set to the Helm release name at deployment time. |

----------------------------------------------
Autogenerated from chart metadata using [helm-docs v1.16.1](https://github.com/norwoodj/helm-docs/releases/v1.16.1)
