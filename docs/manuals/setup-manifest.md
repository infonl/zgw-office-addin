# Azure Registration Manual ZGW Office Add-In

## Introduction

This user guide is intended for the administrators/users of the microsoft Add-In. This guide will describe how the manifest files can be retrieved and configured to load in the office-add-in.  
There are two manifest variants — one for Outlook (mail add-in) and one for other Office hosts (Word).  
Before following this manual make sure that you have [setup the azure registration](./azure-setup-manual.md) first

## Information about the manifest files

The manifest files serve as guides for Outlook and other Office applications on how to install and display the add-in. They contain essential information such as the add-in’s title, description, permissions, and the web location where its content is hosted. In this way, the manifest files ensure that the add-in is correctly recognized and made available to users within Outlook.

### Manifest version

The `<Version>` in both manifests is the release version (the git tag, e.g. `v1.1.0`), which is also used for the Docker image and the `app_version` metric. The release workflow passes it to the build as `APP_VERSION`; a local build uses the `package.json` version of the add-in. Office only accepts numeric versions, so a suffix is dropped: development build `1.2.0-dev` gets manifest version `1.2.0`.

Office only accepts add-in versions of 1.0 or higher. Release `v0.12.0` has manifest version `1.0.9.364`, because that release still prefixed the `package.json` version with `1.`.

At startup the frontend container logs both versions, and it refuses to start if a manifest is invalid, for example when the manifest version is lower than 1.0 or the frontend URL does not use https.

## Retrieve the manifest files

Follow the following steps:

1. For Word: go to `https://<OFFICE_ADD_IN_HOST_NAME>/manifest-office.xml`, where `<OFFICE_ADD_IN_HOST_NAME>` is the host name of the server where the add-in is hosted.
2. For Outlook: go to `https://<OFFICE_ADD_IN_HOST_NAME>/manifest-outlook.xml`, where `<OFFICE_ADD_IN_HOST_NAME>` is the host name of the server where the add-in is hosted.
3. Save the desired manifest file by choosing File → Save As (or right-click the link and select Save link as…) to download it as a .xml file.
4. Locate the `<WebApplicationInfo>` section in the text file — these values need to be updated in the next step.
5. Save the file using the same name as the variant (for example, `manifest-office.xml` or `manifest-outlook.xml`).

## Update the <WebApplicationInfo> values

The `<WebApplicationInfo>` section in the manifest connects the add-in to the correct Azure Active Directory application. You need to replace the placeholder values with the correct information from the registered app in Azure.
Inside the `<WebApplicationInfo>` place the following values

![webAppInfo](./images/setup-manifest/web-app-info.png)

Replace the `CLIENT_ID` and `APP_URI_ID` with the correct values from Azure

## Loading add-ins

### Office Add-ins
To load the add-in into office select Add-ins

![Add-Ins](./images/setup-manifest/add-ins.png)

From here select **Advanced → Upload My Add-In → Browse** to your saved manifest and upload it:

- For Word & Excel: upload `manifest-office.xml`

The add-ins are now available for use. Follow the [user manual](./user-manual.md) for detailed instructions.

### Outlook Add-in
To load the add-in into outlook visit the following page

1. Go to [https://aka.ms/olksideload](https://aka.ms/olksideload).
2. Select **My Add-ins** (called **Mijn invoegtoepassingen** in the Dutch Outlook interface).  
3. Click the **+ Add** button and select the `manifest-outlook.xml` file.
    ![add-add-in-outlook](./images/setup-manifest/outlook-loader.png)
4. Install the manifest and reload the page (CTRL+R).
5. Select the email which you want to link to the case.
6. Click on **Apps**.

    ![apps](./images/setup-manifest/outlook-apps.png)
7. Select the add-in.

The add-in is now available for use. Follow the [user manual](./user-manual.md) for detailed instructions.


