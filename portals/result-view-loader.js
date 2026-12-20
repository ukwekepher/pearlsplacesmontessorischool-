(() => {
    let request;
    try {
        request = JSON.parse(window.name);
    } catch {
        return;
    }

    if (!request || request.type !== "pearls-place-result-view" || typeof request.file !== "string") {
        return;
    }

    window.name = "";
    window.opener = null;

    const showStatus = (message, isError = false) => {
        if (typeof window.setStatus === "function") {
            window.setStatus(message, isError);
        } else if (typeof window.setDraftStatus === "function") {
            window.setDraftStatus(message);
        }
    };

    const returnToChecker = () => {
        if (typeof request.returnUrl !== "string") {
            return;
        }
        const returnUrl = new URL(request.returnUrl, window.location.href);
        const isCheckerPage = returnUrl.pathname.endsWith("/parents/result-potal-three.html") ||
            returnUrl.pathname.endsWith("/admin/ReportsheetPortal.html");
        if (returnUrl.origin === window.location.origin && isCheckerPage) {
            window.location.replace(returnUrl.href);
        }
    };

    const load = window.applyRecord || window.apply;
    if (typeof load !== "function") {
        showStatus("This portal cannot load a saved result.", true);
        return;
    }

    fetch(new URL(request.file, window.location.href))
        .then(response => {
            if (!response.ok) {
                throw new Error(`Result file could not be loaded (${response.status}).`);
            }
            return response.json();
        })
        .then(async data => {
            if (load === window.applyRecord && (!data || !Array.isArray(data.subjects))) {
                throw new Error("The selected file is not a primary-school result.");
            }
            if (load === window.apply && (!data || !data.fields || !Array.isArray(data.ratings))) {
                throw new Error("The selected file is not an early-years report.");
            }
            load(data);
            if (request.action === "download" || request.action === "save") {
                if (document.readyState !== "complete") {
                    await new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
                }
                const downloadPDF = window.downloadAsPDF || window.directDownloadPDF;
                if (typeof downloadPDF !== "function") {
                    throw new Error("This portal does not provide PDF downloads.");
                }
                await downloadPDF();
                await new Promise(resolve => window.setTimeout(resolve, 500));
                returnToChecker();
            } else if (request.action === "print") {
                if (document.readyState !== "complete") {
                    await new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
                }
                window.addEventListener("afterprint", returnToChecker, { once: true });
                if (typeof window.printPDF === "function") {
                    window.printPDF();
                } else {
                    window.print();
                }
            } else {
                showStatus(`Loaded saved result for ${data.studentName || data.fields.pupilName}.`);
            }
        })
        .catch(error => {
            console.error("Could not process the selected student result.", error);
            showStatus(
                request.action === "download"
                    ? "The PDF could not be downloaded. Check the portal status and try again."
                    : "Could not load this JSON report. Open the school site through a local or hosted web server, then try again.",
                true
            );
        });
})();
