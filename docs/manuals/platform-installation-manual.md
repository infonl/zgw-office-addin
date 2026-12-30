# ZGW Office Add-In Componenten Installatie

De ZGW Office Add-In bestaat uit verschillende componenten die samen zorgen voor de integratie met Microsoft Word en de 
ZGW APIs. Deze componenten moeten correct worden geïnstalleerd en geconfigureerd om de add-in goed te laten 
functioneren.

## Componenten overzicht
De ZGW Office Add-In bestaat uit de volgende componenten:
- **ZGW Office Add-In**: De add-in die geïnstalleerd is in de Microsoft Word desktop en webversie. Deze add-in is beschikbaar voor installatie vanuit de ZGW Office Frontend Proxy via een `metadata.xml` bestand.
- **ZGW Office Frontend Proxy**: Een proxy service die de communicatie tussen de ZGW Office Add-In en de ZGW Office Backend Service mogelijk maakt. Deze service is verantwoordelijk voor het doorsturen en valideren van verzoeken van de add-in.
- **ZGW Office Backend Service**: De backend service die de communicatie met de ZGW APIs mogelijk maakt. Deze service is verantwoordelijk voor verdere koppelingen binnen het Applications Platform waarin de ZGW APIs en Objecten API draaien.

Zie voor meer informatie de [C4 Context Diagram](https://c4model.com/diagrams/system-context) documentatie.

## Voorbereiding
Voordat je begint met de installatie, zorg ervoor dat de je volgende stappen hebt voltooid:

Zorg dat een URL beschikbaar is waar de ZGW Office Add-In kan worden gehost, deze locatie is nodig voor de 
configuratie.

Maak een secret key aan die gebruikt wordt voor het genereren en valideren van JWT tokens voor veilige communicatie 
tussen de add-in backend en Open Zaak API's. Deze sleutel moet veilig worden bewaard en niet openbaar worden gemaakt.

De backend controleert bij ieder verzoek het token van de gebruiker tegen de Entra ID tenant (handtekening, issuer,
audience en geldigheid) en haalt daarvoor de publieke sleutels op bij `https://login.microsoftonline.com`. De backend
moet die host dus kunnen bereiken; dat was al nodig voor het ophalen van Microsoft Graph tokens (OBO).
Vul bij `common.msalTenantId` de tenant ID (een GUID) in, geen domeinnaam zoals `contoso.onmicrosoft.com`; met een
domeinnaam start de backend niet. De backend accepteert alleen tokens met als audience de client ID of de Application
ID URI uit `common.msalApplicationIdUri` (bijvoorbeeld `api://<host van common.frontendUrl>/<client ID>`).

## Installatie van de ZGW Office Add-In

De installatie van de ZGW Office Add-In bestaat uit het installeren van de frontend en backend componenten. Hiervoor is
een Helm chart beschikbaar die de installatie en configuratie van deze componenten vereenvoudigt.

De Helm chart voor de ZGW Office Add-In is beschikbaar op https://infonl.github.io/zgw-office-addin/ en kan worden toegevoegd aan uw Helm repository met de volgende commando's:

```bash 
helm repo add officeaddin https://infonl.github.io/zgw-office-addin/
helm repo update
```

### Maximale uploadgrootte
Documenten worden base64-gecodeerd naar de backend gestuurd, waardoor een verzoek ongeveer 4/3 keer zo groot is als
het document. `frontend.maxBodySize` (standaard `80M`, genoeg voor documenten tot ongeveer 60 MB) bepaalt de maximale
grootte van een verzoek, zowel in de frontend proxy als in de backend. Een ingress vóór de add-in moet minstens
dezelfde grootte toestaan; ingress-nginx staat standaard maar 1 MB toe, stel daar bijvoorbeeld
`nginx.ingress.kubernetes.io/proxy-body-size: 80m` in. Gaat het verkeer van de backend naar Open Zaak ook via een
ingress, dan geldt daar hetzelfde.

Let op: Open Zaak 1.31 (PodiumD 4.11) weigert verzoeken groter dan 2,5 MB met de melding `RequestDataTooBig`. Dat is
de standaardwaarde van Django's `DATA_UPLOAD_MAX_MEMORY_SIZE`, en die is niet via een omgevingsvariabele aan te passen.
Met Open Zaak 1.31 kunnen daardoor alleen documenten tot ongeveer 1,8 MB worden gekoppeld, ongeacht
`frontend.maxBodySize`.

### Security headers en framing
De frontend stuurt op alle pagina's, ook de taskpane, de security headers `Content-Security-Policy`
(`frame-ancestors`), `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options` en
`Strict-Transport-Security`. Office laadt de add-in in een frame; `frame-ancestors` zorgt dat alleen de add-in zelf
en de Office-hosts dat mogen, zodat een andere site de add-in niet kan framen (clickjacking). `X-Frame-Options` wordt
bewust niet gestuurd, omdat Office op het web de add-in dan niet kan laden.

`frontend.frameAncestors` (omgevingsvariabele `FRAME_ANCESTORS`) bepaalt welke hosts de add-in mogen framen. De
standaardwaarde dekt Word, Excel en Outlook op het web en in de desktop-apps; pas deze alleen aan als Office de add-in
vanaf een andere host laadt. Een ingress vóór de add-in hoeft deze headers niet meer zelf toe te voegen, en mag geen
`X-Frame-Options` toevoegen.

### Helm chart en values
De definitie van de Helm chart is te vinden in de `charts/office-add-in` directory van de repository, daar staat ook
een [README.md](../../charts/office-add-in/README.md) bestand met meer informatie over de installatie en configuratie 
van de add-in.

Controleer de `values.yaml` file in de Helm chart voor de configuratie opties. De opties die verplicht ingevuld
moeten worden zijn:
- `common.frontendUrl`: De publieke URL waarop de add-in gehost wordt (de frontend).
- `common.msalTenantId`: De Directory (tenant) ID van de app registratie in Entra ID.
- `common.msalClientId`: De Application (client) ID van de app registratie in Entra ID.
- `backend.zgwApis.url`: De basis URL van de Open Zaak API's die de add-in gebruikt.
- `backend.zgwApis.secret`: De secret key die gebruikt wordt voor het ondertekenen van de JWT tokens richting Open Zaak.
- `backend.msalSecret`: De client secret van de app registratie in Entra ID.

De laatste twee zijn secrets; zie hieronder hoe die aan de chart worden meegegeven.

### Secrets
De backend gebruikt twee secrets: de secret key voor Open Zaak (`JWT_SECRET`) en de client secret van Entra ID
(`MSAL_SECRET`). De backend leest beide uit een Kubernetes Secret, nooit als platte waarde in de Deployment. Er zijn
twee manieren om dat Secret te vullen:

1. **Via de values (standaard).** Vul `backend.zgwApis.secret` en `backend.msalSecret` in. De chart maakt dan zelf
   een Secret `<release>-zgw-office-addin-backend` aan met de keys `jwt-secret` en `msal-secret`. Bij een wijziging
   van een secret herstart de backend automatisch.
2. **Via een bestaand Secret.** Maak zelf een Secret aan, of laat dat vullen door bijvoorbeeld External Secrets
   vanuit OpenBao of Azure Key Vault, en verwijs ernaar met `backend.existingSecret`. De secrets hoeven dan niet in
   de values te staan, en de chart maakt geen eigen Secret aan. Wijzigt het Secret, herstart dan zelf de backend
   (bijvoorbeeld met `kubectl rollout restart deployment`).

Voorbeeld van de tweede manier:

```bash
kubectl create secret generic office-addin-secrets \
  --from-literal=jwt-secret='<secret key voor Open Zaak>' \
  --from-literal=msal-secret='<client secret van Entra ID>'
```

```yaml
backend:
  existingSecret: office-addin-secrets
  # Alleen nodig als de keys in het Secret anders heten dan jwt-secret en msal-secret
  existingSecretKeys:
    jwtSecret: jwt-secret
    msalSecret: msal-secret
```
