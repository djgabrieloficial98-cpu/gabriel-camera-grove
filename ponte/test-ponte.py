"""Testes isolados do iniciador; não acessam câmera, Mac nem internet."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


class BridgeTests(unittest.TestCase):
    def run_bridge(self, answers):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copy(Path(__file__).with_name("iniciar.sh"), root)
            (root / "local-cert.pem").touch()
            (root / "local-key.pem").touch()
            fake = root / "fake"
            fake.mkdir()
            scripts = {
                fake / "uname": '#!/bin/sh\ncase "$1" in -s) echo Darwin;; -m) echo arm64;; esac\n',
                fake / "curl": "#!/bin/sh\nexit 0\n",
                root / "mkcert": "#!/bin/sh\nexit 0\n",
                root / "mediamtx": '#!/bin/sh\ncp mediamtx-run.yml captured.yml\nstat -c %a mediamtx-run.yml > permissions\nsleep 2\n',
            }
            for path, content in scripts.items():
                path.write_text(content)
                path.chmod(0o700)
            env = dict(os.environ, PATH=f"{fake}:{os.environ['PATH']}")
            result = subprocess.run(
                ["bash", "iniciar.sh"], cwd=root, env=env, input=answers,
                capture_output=True, text=True, timeout=10,
            )
            config = (root / "captured.yml").read_text() if (root / "captured.yml").exists() else ""
            permissions = (root / "permissions").read_text().strip() if config else ""
            return result, config, permissions, (root / "mediamtx-run.yml").exists()

    def test_office_only_local_https_and_private_cleanup(self):
        result, config, permissions, remains = self.run_bridge(
            "https://panel.example/cameras\n\n\n\nExample@?#\\Test\n"
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("hlsAddress: 127.0.0.1:8888", config)
        self.assertIn("hlsEncryption: yes", config)
        self.assertIn("hlsAllowOrigin: 'https://panel.example'", config)
        self.assertIn("rtsp://admin:Example%40%3F%23%5CTest@192.168.1.36", config)
        self.assertNotIn("  estudio:", config)
        for protocol in ("rtsp", "rtmp", "webrtc", "srt"):
            self.assertIn(f"{protocol}: no", config)
        self.assertEqual(permissions, "600")
        self.assertFalse(remains)
        self.assertNotIn("Example", result.stdout + result.stderr)
        self.assertIn("NÃO confirma imagem", result.stdout)
        self.assertNotIn("trycloudflare", config)

    def test_no_credentials_stops_without_starting(self):
        result, config, _, remains = self.run_bridge("https://panel.example\n\n\n\n\n")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(config, "")
        self.assertFalse(remains)

    def test_non_https_origin_rejected(self):
        result, config, _, remains = self.run_bridge("http://panel.example\n")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(config, "")
        self.assertFalse(remains)


if __name__ == "__main__":
    unittest.main()