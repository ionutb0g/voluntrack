"""Keep checkout running even when clients disconnect."""

import logging
import threading
import time

bind = "0.0.0.0:8000"
workers = 2
threads = 4
accesslog = "-"
control_socket_disable = True


def post_worker_init(worker):
    from django.db import connections
    from django.utils.timezone import now

    from activities.attendance import finish_due

    def settle():
        while worker.alive:
            time.sleep(5)
            try:
                # Checkout locks the eligible attendance rows.
                finish_due(now())
            except Exception:
                logging.exception("Automatic checkout failed")
            finally:
                connections.close_all()

    threading.Thread(target=settle, daemon=True).start()
