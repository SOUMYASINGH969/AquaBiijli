build-SolarGeyserFunction:
	mkdir -p "$(ARTIFACTS_DIR)/src"
	cp lambda_handler.py "$(ARTIFACTS_DIR)/"
	cp src/*.py "$(ARTIFACTS_DIR)/src/"
	python3 -m pip install -r lambda-requirements.txt -t "$(ARTIFACTS_DIR)"
