const pendingFriendRequests = new Set();


async function respondToFriendRequest(requestId, action, button) {
    const isAccept = action === "accept";
    const requestKey = String(requestId);
    if (pendingFriendRequests.has(requestKey) || button.disabled) return;

    if (!confirm(
        isAccept
            ? "Zaakceptować zaproszenie do znajomych?"
            : "Odrzucić zaproszenie do znajomych?"
    )) {
        return;
    }

    pendingFriendRequests.add(requestKey);
    const relatedButtons = Array.from(document.querySelectorAll(
        "[data-accept-request], [data-reject-request]"
    )).filter(item => item.dataset.acceptRequest === requestKey ||
        item.dataset.rejectRequest === requestKey);
    const previousStates = relatedButtons.map(item => [item, item.disabled]);
    relatedButtons.forEach(item => { item.disabled = true; });
    button.disabled = true;
    button.textContent = "Przetwarzanie...";

    try {
        const csrfResponse = await fetch("/api/Csrf/token", {
            credentials: "same-origin",
            cache: "no-store"
        });

        if (!csrfResponse.ok) {
            throw new Error("Nie udało się pobrać tokenu CSRF.");
        }

        const csrf = await csrfResponse.json();
        if (!csrf?.token) throw new Error("Serwer nie zwrócił tokenu CSRF.");

        const response = await fetch(
            `/api/Friends/requests/${requestId}/${action}`,
            {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "X-CSRF-TOKEN": csrf.token
                }
            }
        );

        const result = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(
                result?.message || "Nie udało się odpowiedzieć na zaproszenie."
            );
        }

        alert(result?.message || (isAccept ? "Zaakceptowano zaproszenie." : "Odrzucono zaproszenie."));

        await Promise.all([
            loadFriends(),
            loadRequests()
        ]);

    } catch (error) {
        alert(error.message);
        console.error(error);

        previousStates.forEach(([item, wasDisabled]) => {
            if (item.isConnected) item.disabled = wasDisabled;
        });
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = isAccept ? "Akceptuj" : "Odrzuć";
        }
    } finally {
        pendingFriendRequests.delete(requestKey);
    }
}

function acceptFriendRequest(requestId) {
    const button = document.querySelector(
        `[data-accept-request="${requestId}"]`
    );

    if (button) {
        respondToFriendRequest(requestId, "accept", button);
    }
}

function rejectFriendRequest(requestId) {
    const button = document.querySelector(
        `[data-reject-request="${requestId}"]`
    );

    if (button) {
        respondToFriendRequest(requestId, "reject", button);
    }
}
