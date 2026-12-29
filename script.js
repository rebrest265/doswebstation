var AUDIOBUFFSIZE = 2048;
var AUDIO_RING_SIZE = 64000;
var AUDIO_PREBUFFER_SAMPLES = 4096; // ~42ms stereo (2048 frames)
var AUDIO_MAX_DRIFT_SAMPLES = 48000; // ~500ms stereo before resync
var SAVE_PAIR_VERSION = 1;
var SAVE_FILE_MAGIC = "DWSAVE01";

const SaveTypes = {
	Savestate: "savestate",
	Disk: "disk",
	ISO: "iso",
	BaseImage: "baseimage",
	Pair: "pair",
}


class MyClass {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.frameWidth = 640;
        this.frameHeight = 480;
		this.rgbaDestination = new Uint8ClampedArray(640 * 480 * 4);
		this.rgbaDestination32 = new Uint32Array(this.rgbaDestination.buffer);
		this.imageData = new ImageData(this.rgbaDestination, 640, 480);
		this._cachedRgbSource = null;
		this._cachedRgbPointer = -1;
		this._cachedRgbSize = -1;
		this._cachedHeapBuffer = null;
        this.showFPS = true;
        this.onscreenKeyboard = false;
        this.lastHeapLength = 0;
        this.rafId = null;
        this.isSaving = false;
        this._pendingExportSaveFile = false;
        this.isCleanedUp = false;
        this._canvasClickBound = null;
        this._audioResumeBound = null;
        this._visibilityChangeBound = null;
        this._audioNeedsResync = false;
        this._lastAudioSampleL = 0;
        this._lastAudioSampleR = 0;
        this.dbListPairs = [];
        this.rom_name = '';
        this.rom_size = 0;
        this.iosMode = false;
        this.base_name = '';
        this.initCount = 0;
        this.baseImageSaved = false;
        this.isoSaved = false;
        this.exportFilesRequested = false;
        this.canvasHeight = 480;
        this.ram = 32;
        this.initialHardDrive = 'hd_520';
        this.dosVersion = '7.1';
        this.iso_loaded = false;
        this.noIso = false;
        this.importedFileNames = [];
        this.isSpecialHandler = false;
        this.img_loaded = false;
        this.cueFile = '';
        this.hasBinCue = false;
        this.audioInited = false;
        this.dblistSavestates = [];
        this.dblistBaseImages = [];
        this.dblistIsos = [];
        this.multiFiles = [];
        this.multiFileMode = false;
        this.singleFileUpload = false;
        this.loading = true;
        this.isoName = '';
        this.loginModalOpened = false;
        this.noCloudSave = true;
        this.dosSaveStates = [];
        this.allSaveStates = [];
        this.baseHardDrive = null;
        this.compareCount = 0;
        this.doIntegrityCheck = false;
        this.showLoadAndSavestate = false;
        this.loadSavestateAfterBoot = false;
        this.autoKeyboard = false;
        this.autoKeyboardTimer = 0;
        this.autoKeyboardInterval = 48*180; //three minutes (audioprocessrecurring gets called 48 times a second)
        this.lastCalledTime = new Date();
        this.fpscounter = 0;
        this.currentfps = 0;
        this.fpsInterval = 1000 / 60;
        this.then = Date.now();
        this.hardDiskFallbackFromFloppy = false;
        this.ranWindowsSetup = false;
        this.win95InstallationFix = false;
        this.winNotFoundCommands = '';
        this.doswasmxBatFound = false;

        this.specialFileHandlers = 
        [
            '.7z',
            '.zip',
            '.bin',
            '.cue',
            '.img',
            '.iso'
        ];
        document.getElementById('file-upload').addEventListener('change', this.uploadRom.bind(this));
        document.getElementById('file-import').addEventListener('change', this.importFiles.bind(this));
        const saveFileInput = document.getElementById('save-file-import');
        if (saveFileInput) {
            saveFileInput.addEventListener('change', this.importSaveFile.bind(this));
        }

        this.rivetsData = {
            mobileMode: false,
            darkMode: false,
            inputController: null,
			cpu: 'auto',
            beforeEmulatorStarted: true,
            loggedIn: false,
            romList: [],
            hasCloud: false,
            password: '',
            message: '',
            moduleInitializing: true,
            dblistDisks: [],
            settings: {
                CLOUDSAVEURL: "",
                DEFAULTIMG: ""
            },
            isoMounted: false,
            noLocalSave: true,
            floppyMounted: false,
            isDosMode: true,
            lblError: '',
            initialInstallation: false,
            changeCD: false,
            changeFloppy: false,
            loadFloppy: false,
            noCopyImport: false,
        };

        this.configuration = {
            startupScript: '',
        }

        //comes from settings.js
        this.rivetsData.settings = window["DOSWASMSETTINGS"];

        if (this.rivetsData.settings.CLOUDSAVEURL)
        {
            this.rivetsData.hasCloud = true;
        }

        if (window["ROMLIST"].length > 0)
        {
            window["ROMLIST"].forEach(rom => {
                this.rivetsData.romList.push(rom);
            });
        }
        

        rivets.formatters.ev = function (value, arg) {
            return eval(value + arg);
        }
        rivets.formatters.ev_string = function (value, arg) {
            let eval_string = "'" + value + "'" + arg;
            return eval(eval_string);
        }

        rivets.bind(document.getElementById('maindiv'), { data: this.rivetsData });
        rivets.bind(document.getElementById('importModal'), { data: this.rivetsData });
        rivets.bind(document.getElementById('loginModal'), { data: this.rivetsData });
        rivets.bind(document.getElementById('settingsModal'), { data: this.rivetsData });
        rivets.bind(document.getElementById('divInstructions'), { data: this.rivetsData });
        rivets.bind(document.getElementById('mobileDiv'), { data: this.rivetsData });
        rivets.bind(document.getElementById('mobileButtons'), { data: this.rivetsData });
        

        this.detectBrowser();
        this.setupDragDropRom();
        this.createDB();
        this.retrieveSettings();

        if (this.rivetsData.hasCloud)
        {
            this.setupLogin();
            let hours = new Date().getHours();
            if (hours < 7 || hours > 20)
            {
                this.btnDarkMode();
            }
        }


        $('#topPanel').show();
        $('#errorOuter').show();
        
    }

    btnDarkMode(){

        this.rivetsData.darkMode = !this.rivetsData.darkMode;
        
        if (this.rivetsData.darkMode)
        {
            $("body").addClass("darkMode");
        }
        else
        {
            $("body").removeClass("darkMode");
        }
    }

    detectBrowser(){
        if (navigator.userAgent.toLocaleLowerCase().includes('iphone'))
        {
            this.iosMode = true;
            try {
                let iosVersion = navigator.userAgent.substring(navigator.userAgent.indexOf("iPhone OS ") + 10);
                iosVersion = iosVersion.substring(0, iosVersion.indexOf(' '));
                iosVersion = iosVersion.substring(0, iosVersion.indexOf('_'));
                this.iosVersion = parseInt(iosVersion);
            } catch (err) { }
        }
        if (window.innerWidth < 600 || this.iosMode)
            this.rivetsData.mobileMode = true;
        else
            this.rivetsData.mobileMode = false;

        // firefox only supports 250 megs??
        if (navigator.userAgent.toLocaleLowerCase().includes('firefox'))
        {
            this.initialHardDrive = 'hd_250';
        }

        if (this.iosMode)
        {
            this.initialHardDrive = 'hd -size 25';
        }

        if (this.rivetsData.mobileMode)
        {
            this.canvasHeight = window.innerWidth / 2;
            console.log('detected mobile mode - canvasheight: ' + this.canvasHeight)
        }
    }

    //DRAG AND DROP ROM
    setupDragDropRom(){
        let dropArea = document.getElementById('dropArea');

        dropArea.addEventListener('dragenter', this.preventDefaults, false);
        dropArea.addEventListener('dragover', this.preventDefaults, false);
        dropArea.addEventListener('dragleave', this.preventDefaults, false);
        dropArea.addEventListener('drop', this.preventDefaults, false);
        
        dropArea.addEventListener('dragenter', this.dragDropHighlight, false);
        dropArea.addEventListener('dragover', this.dragDropHighlight, false);
        dropArea.addEventListener('dragleave', this.dragDropUnHighlight, false);
        dropArea.addEventListener('drop', this.dragDropUnHighlight, false);

        dropArea.addEventListener('drop', this.handleDrop, false);

    }

    preventDefaults(e){
        e.preventDefault();
        e.stopPropagation();
    }

    dragDropHighlight(e){
        $('#dropArea').css({"background-color": "lightblue"});
    }

    dragDropUnHighlight(e){
        $('#dropArea').css({"background-color": "inherit"});
    }

    handleDrop(e){

        myClass.checkIfImgMakeNeeded(e.dataTransfer.files);

        myClass.Run();
        myClass.rivetsData.showProgress = true;

        let dt = e.dataTransfer;
        let files = dt.files;
        
        if (files.length == 1)
        {
            myClass.detectSingleFileUpload(files[0].name);
        }
        else if (files.length > 1)
        {
            myClass.handleMultipleFiles(files, 0);
            return;
        }

        var file = files[0];
        myClass.rom_name = file.name;
        myClass.extractBaseName();

        console.log(file);
        var reader = new FileReader();
        reader.onprogress = function (event) {
            myClass.handleProgress(event, file);
        };
        reader.onload = function (e) {
            console.log('finished loading');
            var byteArray = new Uint8Array(this.result);
            myClass.LoadEmulator(byteArray);
        }
        reader.readAsArrayBuffer(file);

    }

    handleProgress(event, file){
        // console.log('loaded: ' + event.loaded);
        let loaded = event.loaded;
        let total = event.total;
        let percent = (loaded / total)*100;

        loaded = Math.ceil(loaded / 1000000);
        total = Math.ceil(total / 1000000);

        let formatted = file.name + ' ' + loaded + 'MB / ' + total + 'MB';
        
        document.getElementById('myProgress').style.width= percent + '%';
        document.getElementById('myProgress').innerHTML = formatted;
    }
    

    configureEmulator(){

        if (this.rivetsData.password)
            this.loginSilent();

        let size = localStorage.getItem('doswasmx-height');
        if (size) {
            console.log('size found');
            let sizeNum = parseInt(size);
            this.canvasHeight = sizeNum;
        }

        if (this.rivetsData.mobileMode)
        {
            this.setupMobileMode();
            $('#githubDiv').hide();
            $('#errorMobile').show();
        }
        else
        {
            $('#divInstructions').show();
        }

        this.resizeCanvas();

        $('#canvasDiv').show();

        this.rivetsData.inputController.setupMouseMode();
        this.rivetsData.inputController.setupGamePad();

        //start raf loop
        this.isCleanedUp = false;
        if (this.rafId === null) {
            this.onAnimationFrame();
        }
    }
        
    onAnimationFrame() {
        if (myClass.isCleanedUp) {
            myClass.rafId = null;
            return;
        }

        myClass.rafId = window.requestAnimationFrame(myClass.onAnimationFrame);

        if (myClass.rivetsData.inputController) {
            myClass.rivetsData.inputController.processGamepad();
            myClass.rivetsData.inputController.updateControls();
        }
    }

    processPrintStatement(text) {
        console.log(text);

        if (text.includes('globalOnscreenKeyboard'))
        {
            if (text == 'globalOnscreenKeyboard 0')
            {
                this.onscreenKeyboard = false;
            }
            else
            {
                this.onscreenKeyboard = true;
            }
        }

        if (text.includes('Mouse speed'))
        {
            const floatNumber = parseFloat(text.substr(text.indexOf('speed')+6));
            let percent = (floatNumber*100).toFixed(0);
            let newText = 'Mouse Sensitivity ' + percent + '%';
            
            //showToast doesn't work with weird characters
            toastr.success(newText);
            myClass.showToast(percent + ' percent');
        }

        if (text.includes('Emulation speed'))
        {
            let percent = text;
            percent = percent.substr(percent.indexOf('(')+1);
            percent = percent.substr(0,percent.indexOf('%'));

            //showToast doesn't work with weird characters
            toastr.success(percent + ' percent');
            myClass.showToast(percent + ' percent');
        }

        //they tried to load an .img file that turned out to be a floppy disk
        if (text.includes('detected floppy disk'))
        {
            if (this.rivetsData.dblistDisks.length == 0 && !this.rivetsData.settings.DEFAULTIMG)
            {
                //this means they don't have a hard disk
                myClass.base_name = 'mydisk';
                myClass.rivetsData.initialInstallation = true;
            }
            else
            {
                //fall back to using their hard drive
                myClass.base_name = 'mydisk';
                myClass.hardDiskFallbackFromFloppy = true;
            }
        }

        //we detected a floppy disk
        if (text.includes('floppy disk mounted'))
        {
            setTimeout(() => {
                if (myClass.rivetsData.initialInstallation)
                {
                    myClass.sendDosCommands(
                        'imgmake \"' + this.base_name + ".img\" -t " + this.initialHardDrive + "\n" +
                        'imgmount c \"' + this.base_name + ".img\na:\n");
                }
                else if (myClass.hardDiskFallbackFromFloppy)
                {
                    //if they already have a hard disk we load it
                    //currently does not support this.rivetsData.settings.DEFAULTIMG + dragging .img floppy
                    if (this.rivetsData.dblistDisks.length > 0)
                    {
                        this.loadFromDatabase(SaveTypes.Disk);
                    }
                }
                else
                {
                    myClass.sendDosCommands("a:\n");
                }
                myClass.rivetsData.floppyMounted = true;
            }, 
            
            //TODO this is a hack
            //dos commands should queue up rather
            //than overwrite eachother
            500);
        }



        //this means we detected the windows cd
        if (text.includes("iso mounted root file: WIN98") || text.includes("iso mounted root file: WIN95"))
        {
            //auto start the setup process - only do this once
            if (!myClass.ranWindowsSetup)
            {
                myClass.ranWindowsSetup = true;
                setTimeout(() => {
                    myClass.rivetsData.initialInstallation = true;
                    myClass.sendDosCommands("d:setup.exe\n");
                }, 50);

                //set cpu to max during windows installation
                setTimeout(() => {
                    myClass.updateCpuNeil('cycles=max');
                }, 100);
            }
        }

        if (text.includes('windows not found') || text.includes('found noboot.txt'))
        {
            //if we don't detect a windows installation just send
            //them to the C drive
            setTimeout(() => {

                let dosCommands = "c:\n";

                //if we found a DOSWASMX.BAT we run it
                if (myClass.doswasmxBatFound)
                {
                    dosCommands += 'doswasmx.bat\n'
                }

                //add any additional commands appended based on the rom file
                dosCommands += myClass.winNotFoundCommands;

                //send it to the dos shell
                myClass.sendDosCommands(dosCommands);

                //clear it for next time
                myClass.winNotFoundCommands = '';
            }, 50);
        }

        if (text.includes('Parsing command line: d:setup.exe'))
        {
            //a bunch of hacks to get it to dismiss the install
            //warnings for win95rtm, win95osr2, and win98se
            if (myClass.rivetsData.initialInstallation)
            {
                setTimeout(() => {
                    myClass.sendKey(52); //enter
                }, 1000); 
                setTimeout(() => {
                    myClass.sendKey(49); //escape
                }, 3000);
                setTimeout(() => {
                    myClass.sendKey(52); //enter
                }, 3100);
            }
        }

        if (text.includes('Plug & Play OS reports itself inactive'))
        {
            //this is hack during windows 95 installation 
            //where it doesnt detect one of the restarts
            if (myClass.rivetsData.initialInstallation && !myClass.win95InstallationFix)
            {
                console.log('windows95 fix');
                myClass.win95InstallationFix = true;
                setTimeout(() => {
                    myClass.updateAutoexecAdditional("boot c:\n");
                    // myClass.saveDrive();    
                }, 100);
            }
        }

        if (text.includes('drive mounted C file: DOSWASMX.BAT'))
        {
            myClass.doswasmxBatFound = true;
        }

        if (text.includes('x =='))
        {
            if (text.includes('x == 2'))
            {
                //this means we are booting into windows
                myClass.rivetsData.isDosMode = false;
            }            
            else
            {
                if (text.includes('x == 0'))
                {
                    //this means we explicitly selected shutdown so go to DOS
                }
                else
                {
                    //otherwise they probably picked restart
                    //so send them back to windows
                    setTimeout(() => {
                        myClass.updateAutoexecAdditional("boot c:\n");
                    }, 100);
                }

                //save the hard disk every time we restart/shutdown
                if (!myClass.rivetsData.loggedIn)
                {
                    setTimeout(() => {
                        myClass.saveDrive();    
                    }, 100);
                }

                //we are back to the dos shell
                myClass.rivetsData.isoMounted = false;
                myClass.rivetsData.floppyMounted = false;
                myClass.rivetsData.isDosMode = true;
            }
        }

        if (text.includes('iso drive mounted'))
        {
            //we mounted a cd
            myClass.rivetsData.isoMounted = true;
        }

        //emulator has started event
        if (text.includes('DEBUG_ShowMsg: pixratio 1.000')
            && myClass.loadSavestateAfterBoot) {
            console.log('detected windows started');
            myClass.loadSavestateAfterBoot = false;

            if (myClass.rivetsData.loggedIn && !myClass.noCloudSave)
            {
                //we give it a 5 second delay because we
                //want to wait for the windows startup sound
                setTimeout(() => {
                    myClass.loadCloud();
                }, 5000);
            }
        }

        //this means its done exporting
        if (text.includes('echo DONE'))
        {
            if (this.exportFilesRequested)
            {
                this.exportFilesRequested = false;
                setTimeout(() => {
                    let filearray = Module.FS.readFile("/export.zip");    
                    var file = new File([filearray], "export.zip", {type: "text/plain; charset=x-user-defined"});
                    saveAs(file);
                    Module._neil_clear_autoexec();
                }, 500);
            }
        }

        //this means its done importing
        if (text.includes('echo Import Finished'))
        {
            setTimeout(() => {
                Module._neil_clear_autoexec();
            }, 500);
        }
    }

    

    async initModule(){
        myClass.initCount++;
        myClass.finishInitialization();
        console.log('module initialized');
    }

    //need to wait for both indexedDB and wasm runtime
    finishInitialization()
    {
        if (myClass.initCount == 2)
        {
            myClass.rivetsData.moduleInitializing = false;
            myClass.rivetsData.message = '';

            $('#githubDiv').show();
            this.loading = false;

        }        
    }

    uploadBrowse() {
        this.initAudio();
        document.getElementById('file-upload').click();
    }

    importBrowse() {
        document.getElementById('file-import').click();
    }

    detectSingleFileUpload(fileName) {
        let fileExtension = fileName.substr(fileName.lastIndexOf('.')).toLocaleLowerCase();
        if (!this.specialFileHandlers.includes(fileExtension))
        {
            myClass.singleFileUpload = true;
        }
    }

    getStorageKeyBase() {
        if (this.base_name && this.base_name !== 'blank') {
            return this.base_name;
        }
        return 'win95';
    }

    hasSavedDiskForCurrentGame() {
        const key = this.getStorageKeyBase() + '.disk';
        return this.rivetsData.dblistDisks.includes(key) ||
               this.rivetsData.dblistDisks.includes('win95.disk');
    }

    getSavedDiskKey() {
        const gameKey = this.getStorageKeyBase() + '.disk';
        if (this.rivetsData.dblistDisks.includes(gameKey)) {
            return gameKey;
        }
        if (this.rivetsData.dblistDisks.includes('win95.disk')) {
            return 'win95.disk';
        }
        return gameKey;
    }

    readMemfsFileZeroCopy(path) {
        try {
            const lookup = Module.FS.lookupPath(path, { follow: true });
            const node = lookup && lookup.node;
            if (node && node.contents && typeof node.usedBytes === 'number') {
                return node.contents.subarray(0, node.usedBytes);
            }
        } catch (err) {
            // Fall through to standard readFile
        }
        return Module.FS.readFile(path);
    }

    handleStorageError(err, actionLabel) {
        const name = (err && err.name) ? err.name : '';
        const msg = (err && err.message) ? err.message : '';
        console.error(`Storage error (${actionLabel}):`, err);
        if (name === 'QuotaExceededError' || msg.toLowerCase().includes('quota')) {
            toastr.error(`Storage full: could not ${actionLabel}. Clear old saves or free browser storage.`);
        } else {
            toastr.error(`Error trying to ${actionLabel}.`);
        }
    }

    checkIfImgMakeNeeded(files)
    {
        let hasImgFile = false;
        let firstZipBase = '';

        for(let i = 0; i < files.length; i++)
        {
            const lower = files[i].name.toLocaleLowerCase();
            if (lower.endsWith('img'))
            {
                hasImgFile = true;
            }
            if (!firstZipBase && (lower.endsWith('.zip') || lower.endsWith('.7z') || lower.endsWith('.iso')))
            {
                const dot = files[i].name.lastIndexOf('.');
                firstZipBase = dot > 0 ? files[i].name.substr(0, dot) : files[i].name;
            }
        }

        const expectedDiskKey = firstZipBase ? (firstZipBase + '.disk') : '';
        const hasExistingDisk = (expectedDiskKey && this.rivetsData.dblistDisks.includes(expectedDiskKey)) ||
                                this.rivetsData.dblistDisks.includes('win95.disk');

        if (!hasImgFile && !myClass.rivetsData.settings.DEFAULTIMG && !hasExistingDisk)
        {
            myClass.rivetsData.initialInstallation = true;
        }
        else if (hasExistingDisk)
        {
            myClass.rivetsData.initialInstallation = false;
        }
    }

    uploadRom(event) {

        myClass.checkIfImgMakeNeeded(event.currentTarget.files);
        
        myClass.Run();
        myClass.rivetsData.showProgress = true;

        if (event.currentTarget.files.length == 1)
        {
            myClass.detectSingleFileUpload(event.currentTarget.files[0].name);
        }
        else if (event.currentTarget.files.length > 1)
        {
            myClass.handleMultipleFiles(event.currentTarget.files, 0);
            return;
        }

        var file = event.currentTarget.files[0];
        if (!file) return;
        myClass.rom_name = file.name;
        myClass.extractBaseName();

        console.log(file);
        var reader = new FileReader();
        reader.onprogress = function (event) {
            myClass.handleProgress(event, file);
        };
        reader.onload = function (e) {
            console.log('finished loading');
            var byteArray = new Uint8Array(this.result);
            event.target && (event.target.value = '');
            myClass.LoadEmulator(byteArray);
        };
        reader.onerror = function () {
            console.error('Failed to read ROM file');
            toastr.error('Failed to read selected file');
        };
        reader.readAsArrayBuffer(file);
        // Reset file input so the File reference can be released after reading
        try {
            event.currentTarget.value = '';
        } catch (err) {}
    }

    async parseMultipleFiles()
    {
        console.log('parseMultipleFiles', this.multiFiles);
        this.multiFileMode = true;

        //set some baseline default
        this.rom_name = 'blank.txt';
        let firstBytes = new Uint8Array(5);
        this.extractBaseName();



        for(let i = 0; i < this.multiFiles.length; i++)
        {
            let file = this.multiFiles[i];

            if (file.name.toLocaleLowerCase().endsWith('img'))
            {
                //we prioritize the img name as the rom_name
                //because we want to be sure it uses this as the
                //hard drive when it gets to the LoadEmulator stage
                this.rom_name = file.name;
                this.extractBaseName();

                this.baseHardDrive = file.data;
                let finalByteArray = await this.loadHardDriveDiffs(file.data);
                Module.FS.writeFile('/' + this.base_name + '.img',finalByteArray);

                this.img_loaded = true;
            }
            else if (
                file.name.toLocaleLowerCase().endsWith('iso') || 
                file.name.toLocaleLowerCase().endsWith('.cue'))
            {
                Module.FS.writeFile('/' + file.name,file.data);
                this.isoName = file.name;

                if (file.name.toLocaleLowerCase().endsWith('.cue'))
                {
                    this.hasBinCue = true;
                    this.cueFile = file.name;    
                }

                //if we didn't find an img then use this as the rom_name
                if (!this.rom_name)
                {
                    this.rom_name = file.name;
                    this.extractBaseName();
                }
            }
            else
            {
                //except bin/cue files
                if (file.name.toLocaleLowerCase().endsWith('.bin') )
                {
                    //will handle these manually
                    Module.FS.writeFile('/' + file.name,file.data);
                }
                else
                {
                    //put them in the uploaded folder
                    Module.FS.writeFile('/uploaded/' + file.name,file.data);
                }
                
            }
        }

        //FREE THE MEMORY
        this.multiFiles = null;

        //we want to avoid setting the iso bytes because they were set above
        this.noIso = true;

        this.LoadEmulator(firstBytes);

    }

    handleMultipleFiles(files, index) {

        var file = files[index];
        console.log('processing file ' + (index+1) + ' of ' + files.length, file);

        var reader = new FileReader();

        reader.onprogress = function (event) {
            // console.log('loaded: ' + event.loaded);
            let loaded = event.loaded;
            let total = event.total;
            let percent = (loaded / total)*100;

            loaded = Math.ceil(loaded / 1000000);
            total = Math.ceil(total / 1000000);

            let formatted = '(' + (index+1) + ' of ' + files.length + ') ' +
                file.name + ' ' + loaded + 'MB / ' + total + 'MB';
            
            document.getElementById('myProgress').style.width= percent + '%';
            document.getElementById('myProgress').innerHTML = formatted;
        };
        reader.onload = function (e) {
            var byteArray = new Uint8Array(this.result);
            myClass.multiFiles.push(
                {
                    name: file.name,
                    data: byteArray
                }
            )
            if ( (index+1)<files.length)
            {
                myClass.handleMultipleFiles(files, index + 1);
            }
            else
            {
                myClass.parseMultipleFiles();
            }

        }
        reader.readAsArrayBuffer(file);
    }


    //awful spaghetti code needs major refactoring!
    async LoadEmulator(byteArray){
        console.log('LoadEmulator');


        if (byteArray && byteArray.length)
        {
            this.rom_size = byteArray.length;
        }

        if (this.iso_loaded == false)
        {
            if (!this.noIso)
            {
                if (this.rom_name.toLocaleLowerCase().endsWith('.img'))
                {
                    if (this.rivetsData.hasCloud) {
                        this.baseHardDrive = byteArray;
                    } else {
                        this.baseHardDrive = null;
                    }
                    let finalByteArray = await this.loadHardDriveDiffs(byteArray);
                    Module.FS.writeFile('/' + this.base_name + '.img',finalByteArray);
                }
                else
                {
                    if (this.singleFileUpload)
                        Module.FS.writeFile('/uploaded/' + myClass.rom_name,byteArray);
                    else
                    {
                        Module.FS.writeFile('/' + myClass.rom_name,byteArray);
                    }
                }
            }

            this.iso_loaded = true;



            if (this.rom_name.toLocaleLowerCase().endsWith('.img'))
            {
                //we prioritize drag/dropping an img
                //then we skip loading img
                this.img_loaded = true;
                this.noIso = true;
                this.LoadEmulator();
            }
            else if (this.rivetsData.initialInstallation || !this.rivetsData.loggedIn)
            {

                if (!this.hasSavedDiskForCurrentGame())
                {
                    if (this.rivetsData.settings.DEFAULTIMG)
                    {
                        this.load_file(this.rivetsData.settings.DEFAULTIMG);
                    }
                    else
                    {
                        //this means it is their initial installation
                        this.img_loaded = true;
                        this.rivetsData.initialInstallation = true;
                        this.LoadEmulator();
                    }
                }
                else
                {
                    //load their existing saved disk for this game (never overwrite with imgmake/xcopy)
                    this.rivetsData.initialInstallation = false;
                    this.loadFromDatabase(SaveTypes.Disk);
                }

            }            
            else
            {
                this.load_file(this.base_url + this.base_name + '.img');
            }

            return;

        }
        if (this.img_loaded == false)
        {
            //this will be the base hard drive for applying diffs (only needed in cloud mode)
            this.baseHardDrive = this.rivetsData.hasCloud ? byteArray : null;

            let finalByteArray = await this.loadHardDriveDiffs(byteArray);
            Module.FS.writeFile('/' + this.base_name + '.img',finalByteArray);

            this.img_loaded = true;
        }

        //write font file
        let responseText = await $.ajax({
                url: 'main.ttf',
                beforeSend: function (xhr) {
                xhr.overrideMimeType("text/plain; charset=x-user-defined");
                }
            });
        let responseBytes = new Uint8Array(responseText.length);
        for (let i = 0; i < responseText.length; i++) {
            responseBytes[i] = responseText.charCodeAt(i) & 0xff;
        }
        console.log('main.ttf',responseText.length);
        Module.FS.writeFile('/res/arial.ttf',responseBytes);


        //write dosbox.conf
        var rando = Math.floor(Math.random() * Math.floor(100000));
        let file = './dosbox-x-for-web.conf?v=' + rando;
        responseText = await $.ajax({
            url: './' + file,
            beforeSend: function (xhr) {
                xhr.overrideMimeType("text/plain; charset=x-user-defined");
            }
        });
        console.log(file,responseText.length);


        let multiFileScript = '';
        if (this.multiFileMode)
        {
            //we want to copy the files to the C drive
            multiFileScript = 
                'mount e .\r\n' +
                'xcopy e:\\uploaded\\*.* c:\\uploaded /I /E\r\nmount -u e\r\n';
            if (this.noIso && this.isoName)
            {
                multiFileScript += 'imgmount d \"' + this.isoName + '\"\r\n';
            }
        }

        if (this.configuration.startupScript)
        {
            multiFileScript += this.configuration.startupScript.replace(/;/g, '\r\n');
        }

        if (this.rivetsData.initialInstallation)
        {
            if (this.rom_name.toLocaleLowerCase().endsWith('.iso'))
            {
                responseText = responseText.replace('[autoexec]',
                    '[autoexec]\r\nimgmount d \"' + this.rom_name +
                    '\"\r\nECHO Initial Install\r\n' + 
                    'imgmake \"' + this.base_name + ".img\" -t " + this.initialHardDrive + "\r\n" +
                    'imgmount c \"' + this.base_name + ".img\"\r\nd:\r\n");
            }
            else if (this.hasBinCue)
            {
                responseText = responseText.replace('[autoexec]',
                    '[autoexec]\r\nimgmount d \"' + this.cueFile + '\"\r\n' +
                    '\"\r\nECHO Initial Install\r\n' + 
                    'imgmake \"' + this.base_name + ".img\" -t " + this.initialHardDrive + "\r\n" +
                    'imgmount c \"' + this.base_name + ".img\"\r\nd:\r\n");
            }
            else if (this.rom_name.toLocaleLowerCase().endsWith('.img'))
            {
                responseText = responseText.replace('[autoexec]',
                    '[autoexec]\r\nimgmount c \"' + this.rom_name + '\"\r\n' +
                    'c:\r\n' +
                    'boot c:');
            }
            else if (this.rom_name.toLocaleLowerCase().endsWith('.zip') ||
                     this.rom_name.toLocaleLowerCase().endsWith('.7z'))
            {
                let sanitized = this.sanitizeName(this.rom_name);

                // we want to always copy to the C drive so that 
                // Save Drive will save our changes 
                responseText = responseText.replace('[autoexec]',
                    '[autoexec]\r\nmount d \"' + this.rom_name + '\"\r\n' +
                    'imgmake \"' + this.base_name + ".img\" -t " + this.initialHardDrive + "\r\n" +
                    'imgmount c \"' + this.base_name + ".img\"\r\n" +
                    'XCOPY D:\ C:\\' + sanitized + ' /I /E\r\nmount -u d\r\n' +
                    'c:\r\ncd ' + sanitized + '\r\n');

                if (this.configuration.startupScript)
                {
                    responseText += this.configuration.startupScript.replace(/;/g, '\r\n');
                }
            }
            else
            {
                responseText = responseText.replace('[autoexec]',
                    '[autoexec]\r\n' +
                    'imgmake \"' + this.base_name + ".img\" -t " + this.initialHardDrive + "\r\n" +
                    'imgmount c \"' + this.base_name + ".img\r\n" +
                    'mount e .\r\n' +
                    'e:\r\ncd uploaded\r\n'
                    //the reason we don't want to copy to the c drive on initial install
                    //is because the copy operation is super slow
                    //'xcopy e:\\uploaded\\*.* c:\\uploaded /I /E\r\nmount -u e\r\nc:\r\ncd uploaded\r\n'
                    );
            }
        }
        else if (this.noIso)
        {
            responseText = responseText.replace('[autoexec]',
                '[autoexec]\r\nimgmount c \"' + this.base_name +
                '.img\"\r\n' + multiFileScript + 'boot c:');
        }
        else if (this.rom_name.toLocaleLowerCase().endsWith('.iso'))
        {
            responseText = responseText.replace('[autoexec]',
                '[autoexec]\r\nimgmount c \"' + this.base_name +
                '.img\"\r\nimgmount d \"' + this.base_name +
                '.iso\"\r\n' + multiFileScript + 'boot c:');
        }
        else if (this.rom_name.toLocaleLowerCase().endsWith('.zip') || 
                 this.rom_name.toLocaleLowerCase().endsWith('.7z'))
        {
            let sanitized = this.sanitizeName(this.rom_name);

            // When booting with an existing saved disk, do NOT XCOPY the original zip
            // over C:\<sanitized>, otherwise in-game saves would be overwritten.
            responseText = responseText.replace('[autoexec]',
                '[autoexec]\r\nimgmount c \"' + this.base_name +
                '.img\"\r\n' + multiFileScript + 'boot c:');
            this.winNotFoundCommands = 'cd ' + sanitized + '\r\n';
        }
        else
        {
            //if it's a single unremarkable file we just copy it to C:
            if (this.singleFileUpload)
            {
                multiFileScript = 
                    'mount e .\r\n' +
                    'xcopy e:\\uploaded\\*.* c:\\uploaded /I /E\r\nmount -u e\r\n';
            }

            //as a last resort we always atleast try to boot into windows
            responseText = responseText.replace('[autoexec]',
                '[autoexec]\r\nimgmount c \"' + this.base_name +
                '.img\"\r\n' + multiFileScript + 'boot c:');
        }

        //ram override
        responseText = responseText.replace("memsize=32","memsize=" + this.ram);

        //dos version override
        responseText = responseText.replace("ver=7.1","ver=" + this.dosVersion);

        //cpu override
        responseText = responseText.replace("cycles=auto","cycles=" + this.rivetsData.cpu);
        
        // console.log(responseText);
		Module.FS.writeFile('dosbox.conf',responseText);

        this.WriteConfigFile();

        this.updateAutoexecAdditional = Module.cwrap('neil_update_autoexec_additional', null, ['string']);
        this.showToast = Module.cwrap('neil_show_toast', null, ['string']);
        this.sendKey = Module.cwrap('neil_send_key', null, ['number']);
        this.updateCpuNeil = Module.cwrap('neil_update_cpu', null, ['string']);
        this.changeIso = Module.cwrap('neil_change_iso', null, ['string']);
        this.changeFloppyDisk = Module.cwrap('neil_change_floppy', null, ['string']);
        this.loadFloppyDisk = Module.cwrap('neil_load_floppy', null, ['string']);
        this.sendDosCommands = Module.cwrap('neil_send_dos_commands', null, ['string']);
        this.sendMouseMovement = Module.cwrap('neil_send_mouse_movement', null, ['number','number']);
        this.sendDosControls = Module.cwrap('neil_send_dos_controls', null, 
            ['string','string','string','array','number','string','string']); //arrays are always unsigned byte arrays

        Module.callMain();
        this.configureEmulator();
        this.findSavestateInDatabase();
        this.rivetsData.beforeEmulatorStarted = false;
        
    }

    hideMobileMenu() {
        if (this.rivetsData.mobileMode)
        {
            $("#mobileButtons").hide();
            $('#menuDiv').show();
        }
    }

    setupMobileMode()
    {
        this.canvasWidth = window.outerWidth;
        
        $("#btnHideMenu").show();
        let halfWidth = (window.outerWidth / 2) - 35;

        document.getElementById("menuDiv").style.left = halfWidth + "px";
        document.getElementById('canvasDiv').classList = [];

        this.rivetsData.inputController.setupMobileControls('divTouchSurface');

        $("#mobileDiv").show();
        $("#maindiv").hide();
        $('#canvasDiv').appendTo("#mobileCanvas");

        document.getElementById('maindiv').classList.remove('container');

        //fixes the small gap between canvas and mobile buttons
        document.getElementById('canvas').style.display = 'block';

        //scroll back to top
        try {
            document.body.scrollTop = 0; // For Safari
            document.documentElement.scrollTop = 0; // For Chrome, Firefox, IE and Opera
        } catch (error) { }
    }

    sanitizeName(name){
        
        //get rid of the extension
        if (name.includes('.'))
        {
            name = name.substr(0,name.lastIndexOf('.'))
        }

        //get rid of non alphanumeric and make it uppercase
        name = name.replace(/[^0-9a-z]/gi, '').toLocaleUpperCase();

        //trim
        if (name.length > 6)
        {
            name = name.substr(0,6);
        }
        else if (name.length<3) // as long as its atleast 3 long we leave it
        {
            //fill in the gaps with random numbers
            var rando = Math.floor(Math.random() * Math.floor(100000));
            name += rando;
            if (name.length > 6) name = name.substr(0,6);
        }

        return name;
    }

    readRomProp(key){
        let myselect = document.getElementById('romselect');
        try
        {
            return myselect.options[myselect.selectedIndex].attributes[key].value;
        }
        catch(err)
        {
            return '';
        }
    }

    loadRomAndSavestate(){
        this.loadSavestateAfterBoot = true;
        this.loadRom();
    }

    extractRomName(name){
        if (name.includes('/'))
        {
            name = name.substr(name.lastIndexOf('/')+1);
        }

        return name;
    }

    async loadRom(noIso) {
        
        this.Run();
        

        if (noIso)
        {
            this.noIso = true;
            this.LoadEmulator();
        }
        else
        {
            let romurl = this.readRomProp("value");
            let startupScript = this.readRomProp("startupScript");
            let cpu = this.readRomProp("cpu");
            let ram = this.readRomProp("ram");
            let harddrive = this.readRomProp("harddrive");

    
            if (startupScript) this.configuration.startupScript = startupScript;
            if (cpu) this.rivetsData.cpu = cpu;
            if (ram) this.ram = ram;
            if (harddrive) this.initialHardDrive = harddrive;
    
            console.log(this.configuration);

            this.rom_name = this.extractRomName(romurl);

            if (romurl.toLocaleLowerCase().startsWith('http'))
            {
                this.base_url = romurl.substr(0, romurl.lastIndexOf('/')+1);
            }

            this.extractBaseName();

            this.load_file(romurl);
        }
    }

    async initAudio() {

        if (!this.audioInited)
        {
            this.audioInited = true;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.audioContext = new AudioCtx({
                latencyHint: 'interactive',
                sampleRate: 48000,
            });
            this.gainNode = this.audioContext.createGain();
            this.gainNode.gain.value = 1;
            this.gainNode.connect(this.audioContext.destination);

            this.audioWritePosition = 0;
            this.audioReadPosition = 0;
            this.audioBackOffCounter = 0;
            this._lastAudioSampleL = 0;
            this._lastAudioSampleR = 0;
            this._audioNeedsResync = true;
            this.audioBufferResampled = null;

            if (typeof Module !== 'undefined' && Module._neilGetSoundBufferResampledAddress) {
                this._refreshAudioBufferView();
            }

            this.pcmPlayer = this.audioContext.createScriptProcessor(AUDIOBUFFSIZE, 2, 2);
            this.pcmPlayer.onaudioprocess = this.AudioProcessRecurring.bind(this);
            this.pcmPlayer.connect(this.gainNode);

            this._setupAudioLifecycleListeners();
        }
        else if (this.audioContext && this.audioContext.state === 'suspended')
        {
            this._resumeAudioContext();
        }

    }

    _refreshAudioBufferView() {
        if (typeof Module === 'undefined' || !Module._neilGetSoundBufferResampledAddress || !Module.HEAP16) {
            return false;
        }
        const heapBuffer = Module.HEAP16.buffer;
        if (!this.audioBufferResampled || this.audioBufferResampled.buffer !== heapBuffer) {
            const addr = Module._neilGetSoundBufferResampledAddress();
            if (!addr) return false;
            this.audioBufferResampled = new Int16Array(heapBuffer, addr, AUDIO_RING_SIZE);
            this.lastHeapLength = Module.HEAPU8 ? Module.HEAPU8.length : 0;
        }
        return true;
    }

    _resumeAudioContext() {
        if (!this.audioContext || this.audioContext.state !== 'suspended') return;
        this.audioContext.resume().then(() => {
            this._audioNeedsResync = true;
        }).catch(() => {});
    }

    _setupAudioLifecycleListeners() {
        if (!this._audioResumeBound) {
            this._audioResumeBound = () => {
                if (this.audioContext && this.audioContext.state === 'suspended' && !document.hidden) {
                    this._resumeAudioContext();
                }
            };
            ['pointerdown', 'keydown', 'touchstart'].forEach(evt => {
                document.addEventListener(evt, this._audioResumeBound, { passive: true });
            });
        }
        if (!this._visibilityChangeBound) {
            this._visibilityChangeBound = () => {
                if (document.hidden) {
                    this._audioNeedsResync = true;
                } else {
                    this._audioNeedsResync = true;
                    this._resumeAudioContext();
                }
            };
            document.addEventListener('visibilitychange', this._visibilityChangeBound);
        }
    }

    destroyAudio() {
        if (this._audioResumeBound) {
            ['pointerdown', 'keydown', 'touchstart'].forEach(evt => {
                document.removeEventListener(evt, this._audioResumeBound);
            });
            this._audioResumeBound = null;
        }
        if (this._visibilityChangeBound) {
            document.removeEventListener('visibilitychange', this._visibilityChangeBound);
            this._visibilityChangeBound = null;
        }
        if (this.pcmPlayer) {
            this.pcmPlayer.onaudioprocess = null;
            try { this.pcmPlayer.disconnect(); } catch (e) {}
            this.pcmPlayer = null;
        }
        if (this.gainNode) {
            try { this.gainNode.disconnect(); } catch (e) {}
            this.gainNode = null;
        }
        if (this.audioContext) {
            const ctx = this.audioContext;
            this.audioContext = null;
            try { ctx.close(); } catch (e) {}
        }
        this.audioBufferResampled = null;
        this.audioInited = false;
    }

	//this method keeps getting called when it needs more audio
    //data to play so we just keep streaming it from the emulator
    AudioProcessRecurring(audioProcessingEvent){

        let outputBuffer = audioProcessingEvent.outputBuffer;
        let outputData1 = outputBuffer.getChannelData(0);
        let outputData2 = outputBuffer.getChannelData(1);

        if (this.beforeEmulatorStarted || this.isCleanedUp || !this._refreshAudioBufferView())
        {
            outputData1.fill(0);
            outputData2.fill(0);
            this._lastAudioSampleL = 0;
            this._lastAudioSampleR = 0;
            return;
        }

        if (this.autoKeyboard)
        {
            this.tickAutoKeyboard();
        }

        let writePos = Module._neilGetAudioWritePosition();
        if (writePos < 0 || writePos >= AUDIO_RING_SIZE || (writePos & 1) !== 0) {
            writePos = 0;
        }
        this.audioWritePosition = writePos;

        if (this.audioReadPosition < 0 || this.audioReadPosition >= AUDIO_RING_SIZE || (this.audioReadPosition & 1) !== 0) {
            this.audioReadPosition = writePos;
        }

        // O(1) available samples in ring buffer
        let available = (writePos - this.audioReadPosition + AUDIO_RING_SIZE) % AUDIO_RING_SIZE;

        // Resync on startup, after tab blur/refocus, or if drift grows too large
        if (this._audioNeedsResync || available > AUDIO_MAX_DRIFT_SAMPLES) {
            const targetLag = Math.min(available, AUDIO_PREBUFFER_SAMPLES) & ~1;
            this.audioReadPosition = (writePos - targetLag + AUDIO_RING_SIZE) % AUDIO_RING_SIZE;
            this._audioNeedsResync = false;
        }

        const bufferLen = outputData1.length;
        const ring = this.audioBufferResampled;
        let readPos = this.audioReadPosition;
        let lastL = this._lastAudioSampleL;
        let lastR = this._lastAudioSampleR;

        //the bytes are arranged L,R,L,R,etc.... for each speaker
        for (let sample = 0; sample < bufferLen; sample++) {

            if (writePos !== readPos) {
                lastL = ring[readPos] / 32768;
                lastR = ring[readPos + 1] / 32768;
                outputData1[sample] = lastL;
                outputData2[sample] = lastR;

                readPos += 2;
                if (readPos >= AUDIO_RING_SIZE) {
                    readPos = 0;
                }
            }
            else {
                // Smooth fade-out on underrun to avoid clicks/pops
                lastL *= 0.9;
                lastR *= 0.9;
                outputData1[sample] = lastL;
                outputData2[sample] = lastR;
            }
        }

        this.audioReadPosition = readPos;
        this._lastAudioSampleL = lastL;
        this._lastAudioSampleR = lastR;
    }

    countFPS(){
        this.fpscounter++;
        let delta = (new Date().getTime() - this.lastCalledTime.getTime())/1000;
        if (delta>1)
        {
            this.currentfps = this.fpscounter;
            this.fpscounter = 0;
            this.lastCalledTime = new Date();

            console.log(this.currentfps);
        }
    }

    extractBaseName(){
        try
        {
            this.base_name = this.rom_name.substr(0,this.rom_name.lastIndexOf('.'));
        }
        catch{
            this.base_name = 'blank';
        }
    }

    async load_file(path) {

        console.log('loading ' + path);
        myClass.load_url_request(path);
    }

    load_url_request(path){

        //check cache
        let cleanPath = path.substr(path.lastIndexOf('/')+1);
        if (cleanPath.endsWith('.img'))
        {
            let baseImageName = cleanPath.replace(".img",".baseimage");
            if (myClass.dblistBaseImages.includes(baseImageName))
            {
                myClass.loadFromDatabase(SaveTypes.BaseImage);
                return;
            }
        }
        if (cleanPath.endsWith('.iso'))
        {
            if (myClass.dblistIsos.includes(cleanPath))
            {
                myClass.loadFromDatabase(SaveTypes.ISO);
                return;
            }
        }
        if (cleanPath.endsWith('.zip'))
        {
            const zipBase = cleanPath.substr(0, cleanPath.lastIndexOf('.'));
            const hasSaved = myClass.rivetsData.dblistDisks.includes(zipBase + '.disk') ||
                             myClass.rivetsData.dblistDisks.includes('win95.disk');
            if (!myClass.rivetsData.settings.DEFAULTIMG && !hasSaved)
            {
                myClass.rivetsData.initialInstallation = true;
            }
            else if (hasSaved)
            {
                myClass.rivetsData.initialInstallation = false;
            }
        }

        this.rivetsData.showProgress = true;

        var req = new XMLHttpRequest();
        req.open("GET", path);
        req.overrideMimeType("text/plain; charset=x-user-defined");
        req.onerror = () => console.log(`Error loading ${path}: ${req.statusText}`);
        req.responseType = "arraybuffer";

        req.onprogress = function (event) {
            let loaded = event.loaded;
            let total = event.total;
            let percent = (loaded / total)*100;

            loaded = Math.ceil(loaded / 1000000);
            total = Math.ceil(total / 1000000);

            let formatted = loaded + 'MB / ' + total + 'MB';
            
            document.getElementById('myProgress').style.width= percent + '%';
            document.getElementById('myProgress').innerHTML = formatted;
        };
        req.onload = function (e) {
            console.log('request loaded',e,req);
            var arrayBuffer = req.response; // Note: not oReq.responseText
            try{
                if (req.status==404)
                {
                    console.log('request returned 404');

                    // TODO - this code might not work anymore
                    if (myClass.rivetsData.loggedIn)
                    {
                        myClass.load_file(myClass.rivetsData.settings.DEFAULTIMG);
                    }
                }
                else if (arrayBuffer) {
                    var byteArray = new Uint8Array(arrayBuffer);
                    myClass.LoadEmulator(byteArray);
                }
                else{
                    this.rivetsData.lblError = 'Error downloading data. Try reloading browser.';
                    console.log('error downloading')
                    console.log(req);
                }
            }
            catch(error){
                console.log(error);
                toastr.error('Error Loading Save');
            }
        };

        req.send();
    }

    
    newRom(){
        this.cleanup();
        location.reload();
    }

    cleanup() {
        if (this.isCleanedUp) return;
        this.isCleanedUp = true;

        if (this.rafId !== null) {
            window.cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }

        this.destroyAudio();

        if (this._canvasClickBound) {
            const canvas = document.getElementById('canvas');
            if (canvas) {
                canvas.removeEventListener("click", this._canvasClickBound);
            }
            this._canvasClickBound = null;
        }

        if (this.rivetsData && this.rivetsData.inputController && typeof this.rivetsData.inputController.destroy === 'function') {
            this.rivetsData.inputController.destroy();
        }

        // Release large retained buffers
        this.baseHardDrive = null;
        this.arrayChunks = null;
        this.multiFiles = null;
        this._cachedRgbSource = null;
        this._cachedHeapBuffer = null;
        this.rgbaDestination = null;
        this.rgbaDestination32 = null;
        this.imageData = null;
    }

    onError(message){
        console.log('error triggered',event);
        if (
            !message.includes('user has exited the lock')
            )
        {
            this.rivetsData.lblError = message;
        }
    }

    //prevent dropdown from popping up from keyboard events
    dropdownKeyDown(e){
        e.preventDefault();
        e.stopPropagation();
    }

    fullscreen() {
        let el = document.getElementById('canvasDiv');

        if (el.webkitRequestFullScreen) {
            el.webkitRequestFullScreen();
        }
        else {
            el.mozRequestFullScreen();
        }
    }

    zoomIn(){
        this.canvasHeight += 30;
        localStorage.setItem('doswasmx-height', this.canvasHeight.toString());
        this.resizeCanvas();
        console.log('zoom in');
    }

    zoomOut(){
        this.canvasHeight -= 30;
        localStorage.setItem('doswasmx-height', this.canvasHeight.toString());
        this.resizeCanvas();
        console.log('zoom out');
    }

    mouseDecreaseSpeed(){
        Module._neil_decrease_mouse_sensitivity();
    }

    mouseIncreaseSpeed(){
        Module._neil_increase_mouse_sensitivity();
    }

    speedUp(){
        Module._neilSpeedUp();
    }

    slowDown(){
        Module._neilSlowDown();
    }

    resizeCanvas(){
        let ratio = this.frameHeight / this.frameWidth;
        
        if (this.rivetsData.mobileMode)
            document.getElementById('canvasDiv').style.height = this.canvasWidth * ratio + 'px';
        else
            document.getElementById('canvasDiv').style.height = this.canvasHeight + 'px';
    }

    saveDrive()
    {
        if (this.isSaving) {
            toastr.info('Save already in progress...');
            return;
        }
        if (typeof window.indexedDB === 'undefined') {
            toastr.error('IndexedDB not available in this browser');
            return;
        }
        const imgPath = '/' + this.base_name + '.img';
        let bytes;
        try {
            bytes = this.readMemfsFileZeroCopy(imgPath);
        } catch (err) {
            console.error('Failed to read virtual disk:', imgPath, err);
            toastr.error('Could not read virtual hard drive to save');
            return;
        }

        const keyBase = this.getStorageKeyBase();
        const diskKey = keyBase + '.disk';
        const pairKey = keyBase + '.pair';
        const diskSize = bytes.byteLength;

        this.isSaving = true;
        toastr.info('Saving Hard Drive...');

        const request = indexedDB.open('DOSWASMXDB');
        request.onerror = (ev) => {
            this.isSaving = false;
            this.handleStorageError(ev.target.error, 'open database');
        };
        request.onsuccess = (ev) => {
            const db = ev.target.result;
            let transaction;
            try {
                transaction = db.transaction("DOSWASMXSTATES", "readwrite");
                const store = transaction.objectStore("DOSWASMXSTATES");

                // Save disk and mark any previously paired savestate as superseded
                // so a mismatched old state cannot be loaded onto a newer disk.
                const meta = {
                    version: SAVE_PAIR_VERSION,
                    gameKey: keyBase,
                    timestamp: Date.now(),
                    hasState: false,
                    stateSize: 0,
                    diskSize: diskSize,
                };
                store.put(bytes, diskKey);
                store.put(meta, pairKey);
                bytes = null;
            } catch (err) {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                this.handleStorageError(err, 'save hard drive');
                return;
            }

            transaction.oncomplete = () => {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                if (!this.rivetsData.dblistDisks.includes(diskKey)) {
                    this.rivetsData.dblistDisks.push(diskKey);
                }
                if (!this.dbListPairs.includes(pairKey)) {
                    this.dbListPairs.push(pairKey);
                }
                this.rivetsData.noLocalSave = true;
                this.showToast("Hard Drive Saved");
                toastr.success('Hard Drive Saved');
            };
            transaction.onabort = (event) => {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                this.handleStorageError(event.target.error || transaction.error, 'save hard drive');
            };
            transaction.onerror = (event) => {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                this.handleStorageError(event.target.error || transaction.error, 'save hard drive');
            };
        };
    }

    readFromLocalStorage(localStorageName, name){
        if (localStorage.getItem(localStorageName))
        {
            if (localStorage.getItem(localStorageName)=="true")
                this[name] = true;
            else if (localStorage.getItem(localStorageName)=="false")
                this[name] = false;
            else
                this[name] = localStorage.getItem(localStorageName);
        }
    }

    writeToLocalStorage(localStorageName, name){

        if (typeof(this[name]) == 'boolean')
        {
            if (this[name])
                localStorage.setItem(localStorageName, 'true');
            else        
                localStorage.setItem(localStorageName, 'false');
        }
        else
        {
            localStorage.setItem(localStorageName, this[name]);
        }

    }

    retrieveSettings(){
        this.readFromLocalStorage('doswasmx-ram','ram');
        this.readFromLocalStorage('doswasmx-initialhd','initialHardDrive');
        this.readFromLocalStorage('doswasmx-dosversion','dosVersion');
    }

    saveOptions(){
        this.ram = this.rivetsData.ramTemp;
        this.initialHardDrive = this.rivetsData.initialHardDriveTemp;
        this.dosVersion = this.rivetsData.dosVersionTemp;

        this.writeToLocalStorage('doswasmx-ram','ram');
        this.writeToLocalStorage('doswasmx-initialhd','initialHardDrive');
        this.writeToLocalStorage('doswasmx-dosversion','dosVersion');
    }

    createDB() {

        if (window["indexedDB"]==undefined){
            console.log('indexedDB not available');
            return;
        }

        var request = indexedDB.open('DOSWASMXDB');
        request.onupgradeneeded = function (ev) {
            console.log('upgrade needed');
            let db = ev.target.result;
            let objectStore = db.createObjectStore('DOSWASMXSTATES', { autoIncrement: true });
            objectStore.transaction.oncomplete = function (event) {
                console.log('db created');
            };
        }

        request.onerror = function (ev) {
            console.error('Error opening IndexedDB', ev.target.error);
            myClass.initCount++;
            myClass.finishInitialization();
        };

        request.onsuccess = function (ev) {
            var db = ev.target.result;
            var romStore = db.transaction("DOSWASMXSTATES", "readonly").objectStore("DOSWASMXSTATES");
            try {
                //rewrote using cursor instead of getAllKeys
                //for compatibility with MS EDGE
                romStore.openCursor().onsuccess = function (ev) {
                    var cursor = ev.target.result;
                    if (cursor) {
                        let rom = cursor.key.toString();
                        if (rom.endsWith('.savestate'))
                        {
                            myClass.dblistSavestates.push(rom);
                        }
                        if (rom.endsWith('.disk'))
                        {
                            myClass.rivetsData.dblistDisks.push(rom);
                        }
                        if (rom.endsWith('.iso'))
                        {
                            myClass.dblistIsos.push(rom);
                        }
                        if (rom.endsWith('.baseimage'))
                        {
                            myClass.dblistBaseImages.push(rom);
                        }
                        if (rom.endsWith('.pair'))
                        {
                            myClass.dbListPairs.push(rom);
                        }
                        cursor.continue();
                    }
                    else {
                        try { db.close(); } catch (e) {}
                        myClass.initCount++;
                        myClass.finishInitialization();
                    }
                }

            } catch (error) {
                try { db.close(); } catch (e) {}
                console.log('error reading keys');
                console.log(error);
                myClass.initCount++;
                myClass.finishInitialization();
            }

        }

    }

    findSavestateInDatabase() {
        const keyBase = this.getStorageKeyBase();
        const pairKey = keyBase + '.pair';
        const stateKey = keyBase + '.savestate';

        if (!this.dbListPairs.includes(pairKey) && !this.dblistSavestates.includes(stateKey)) {
            this.rivetsData.noLocalSave = true;
            return;
        }

        if (typeof window.indexedDB === 'undefined') {
            return;
        }

        const request = indexedDB.open('DOSWASMXDB');
        request.onsuccess = (ev) => {
            const db = ev.target.result;
            const tx = db.transaction("DOSWASMXSTATES", "readonly");
            const store = tx.objectStore("DOSWASMXSTATES");
            const pairReq = store.get(pairKey);
            pairReq.onsuccess = () => {
                const meta = pairReq.result;
                if (meta && meta.version === SAVE_PAIR_VERSION && meta.gameKey === keyBase && meta.hasState) {
                    console.log('found valid paired savestate in indexedDB:', pairKey);
                    this.rivetsData.noLocalSave = false;
                } else {
                    this.rivetsData.noLocalSave = true;
                }
                try { db.close(); } catch (e) {}
            };
            pairReq.onerror = () => {
                try { db.close(); } catch (e) {}
            };
        };
    }

    
    /**
     * Description
     * @param {any} data
     * @param {SaveTypes} saveType
     * @returns {any}
     */
    saveToDatabase(data, saveType) {

        if (typeof window["indexedDB"] === "undefined"){
            console.log('indexedDB not available');
            toastr.error('IndexedDB not available');
            return;
        }
        
        console.log('save to database called: ', data.length);

        var request = indexedDB.open('DOSWASMXDB');
        request.onerror = function (ev) {
            myClass.handleStorageError(ev.target.error, 'open database');
        };
        request.onsuccess = function (ev) {
            var db = ev.target.result;
            var transaction = db.transaction("DOSWASMXSTATES", "readwrite");
            var romStore = transaction.objectStore("DOSWASMXSTATES");
            let imgKey = myClass.getStorageKeyBase();

            if (saveType == SaveTypes.Savestate)
            {
                imgKey = imgKey + '.savestate';
            }
            if (saveType == SaveTypes.Disk)
            {
                imgKey = imgKey + '.disk';
            }
            if (saveType == SaveTypes.ISO)
            {
                imgKey = imgKey + '.iso';
            }
            if (saveType == SaveTypes.BaseImage)
            {
                imgKey = imgKey + '.baseimage'
            }

            var addRequest = romStore.put(data, imgKey);
            addRequest.onsuccess = function (event) {
                console.log('data onsuccess');
                if (saveType != SaveTypes.Savestate)
                {
                    toastr.info('Please Wait...');   
                }
            };
            addRequest.onerror = function (event) {
                myClass.handleStorageError(event.target.error, 'save data');
            };
            transaction.onabort = function (event) {
                try { db.close(); } catch (e) {}
                myClass.handleStorageError(event.target.error || transaction.error, 'save data');
            };
            transaction.oncomplete = function(event) {
                try { db.close(); } catch (e) {}
                console.log('transaction completed');
                if (saveType == SaveTypes.Savestate)
                {
                    myClass.showToast("State Saved")
                    toastr.info('State Saved');
                }
                if (saveType == SaveTypes.Disk)
                {
                    if (!myClass.rivetsData.dblistDisks.includes(imgKey)) {
                        myClass.rivetsData.dblistDisks.push(imgKey);
                    }
                    myClass.showToast("Hard Drive Saved")
                    toastr.info('Hard Drive Saved');
                }
                if (saveType == SaveTypes.BaseImage)
                {
                    myClass.showToast("Base Image Saved")
                    toastr.info('Base Image Saved');
                    myClass.baseImageSaved = true;
                    myClass.cacheIsoAndBaseImage();
                }
                if (saveType == SaveTypes.ISO)
                {
                    myClass.showToast("ISO Saved")
                    toastr.info('ISO Saved');
                    myClass.isoSaved = true;
                    myClass.cacheIsoAndBaseImage();

                }
            }
        }
    }

    /**
     * Atomically save BOTH the emulator state and the virtual hard drive
     * along with a versioned manifest in a single IndexedDB transaction.
     */
    saveStateAndDiskAtomic(stateBytes) {
        if (this.isSaving) {
            toastr.info('Save already in progress...');
            return;
        }
        if (typeof window["indexedDB"] === "undefined") {
            toastr.error('IndexedDB not available in this browser');
            return;
        }

        const keyBase = this.getStorageKeyBase();
        const stateKey = keyBase + '.savestate';
        const diskKey = keyBase + '.disk';
        const pairKey = keyBase + '.pair';
        const imgPath = '/' + this.base_name + '.img';

        let diskBytes;
        try {
            diskBytes = this.readMemfsFileZeroCopy(imgPath);
        } catch (err) {
            console.error('Failed to read virtual disk for atomic save:', imgPath, err);
            toastr.error('Could not read virtual hard drive for state save');
            return;
        }

        const meta = {
            version: SAVE_PAIR_VERSION,
            gameKey: keyBase,
            timestamp: Date.now(),
            hasState: true,
            stateSize: stateBytes.byteLength,
            diskSize: diskBytes.byteLength,
        };

        this.isSaving = true;
        toastr.info('Saving State & Hard Drive...');

        const request = indexedDB.open('DOSWASMXDB');
        request.onerror = (ev) => {
            this.isSaving = false;
            this.handleStorageError(ev.target.error, 'open database');
        };
        request.onsuccess = (ev) => {
            const db = ev.target.result;
            let transaction;
            try {
                transaction = db.transaction("DOSWASMXSTATES", "readwrite");
                const store = transaction.objectStore("DOSWASMXSTATES");
                store.put(stateBytes, stateKey);
                store.put(diskBytes, diskKey);
                store.put(meta, pairKey);
                stateBytes = null;
                diskBytes = null;
            } catch (err) {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                this.handleStorageError(err, 'save state and hard drive');
                return;
            }

            transaction.oncomplete = () => {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                if (!this.dblistSavestates.includes(stateKey)) {
                    this.dblistSavestates.push(stateKey);
                }
                if (!this.rivetsData.dblistDisks.includes(diskKey)) {
                    this.rivetsData.dblistDisks.push(diskKey);
                }
                if (!this.dbListPairs.includes(pairKey)) {
                    this.dbListPairs.push(pairKey);
                }
                this.rivetsData.noLocalSave = false;
                this.showToast("State + Drive Saved");
                toastr.success('State and Hard Drive Saved');
            };
            transaction.onabort = (event) => {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                this.handleStorageError(event.target.error || transaction.error, 'save state and hard drive');
            };
            transaction.onerror = (event) => {
                this.isSaving = false;
                try { db.close(); } catch (e) {}
                this.handleStorageError(event.target.error || transaction.error, 'save state and hard drive');
            };
        };
    }

    /**
     * Atomically load BOTH the emulator state and the virtual hard drive,
     * verifying version and size consistency before unserializing.
     */
    loadStateAndDiskAtomic() {
        if (typeof window["indexedDB"] === "undefined") {
            toastr.error('IndexedDB not available in this browser');
            return;
        }

        const keyBase = this.getStorageKeyBase();
        const stateKey = keyBase + '.savestate';
        const diskKey = keyBase + '.disk';
        const pairKey = keyBase + '.pair';

        const request = indexedDB.open('DOSWASMXDB');
        request.onerror = (ev) => {
            this.handleStorageError(ev.target.error, 'open database');
        };
        request.onsuccess = (ev) => {
            const db = ev.target.result;
            const tx = db.transaction("DOSWASMXSTATES", "readonly");
            const store = tx.objectStore("DOSWASMXSTATES");

            let meta = null;
            let stateBytes = null;
            let diskBytes = null;

            const rMeta = store.get(pairKey);
            const rState = store.get(stateKey);
            const rDisk = store.get(diskKey);

            rMeta.onsuccess = () => { meta = rMeta.result; };
            rState.onsuccess = () => { stateBytes = rState.result; };
            rDisk.onsuccess = () => { diskBytes = rDisk.result; };

            tx.oncomplete = () => {
                try { db.close(); } catch (e) {}

                if (!meta || meta.version !== SAVE_PAIR_VERSION || meta.gameKey !== keyBase || !meta.hasState) {
                    toastr.error('No matching saved state + disk pair found. Save State first.');
                    return;
                }
                if (!stateBytes || !diskBytes) {
                    toastr.error('Saved state pair is incomplete and cannot be restored safely.');
                    return;
                }
                if (stateBytes.byteLength !== meta.stateSize || diskBytes.byteLength !== meta.diskSize) {
                    toastr.error('Saved state and disk metadata mismatch — aborting restore to prevent corruption.');
                    return;
                }

                try {
                    const imgName = '/' + this.base_name + '.img';
                    Module.FS.writeFile(imgName, diskBytes);
                    Module.FS.writeFile('/save/1.sav', stateBytes);
                    diskBytes = null;
                    stateBytes = null;
                    this._audioNeedsResync = true;
                    Module._neil_unserialize();
                    this.showToast("State + Drive Loaded");
                    toastr.success('State and Hard Drive Loaded');
                } catch (err) {
                    console.error('Failed to restore state + disk pair:', err);
                    toastr.error('Error restoring saved state and hard drive');
                }
            };
            tx.onerror = (event) => {
                try { db.close(); } catch (e) {}
                this.handleStorageError(event.target.error || tx.error, 'load state and hard drive');
            };
        };
    }


    /**
     * Description
     * @param {SaveTypes} saveType
     * @returns {any}
     */
    loadFromDatabase(saveType) {

        var request = indexedDB.open('DOSWASMXDB');
        request.onsuccess = function (ev) {
            var db = ev.target.result;
            var tx = db.transaction("DOSWASMXSTATES", "readonly");
            var romStore = tx.objectStore("DOSWASMXSTATES");
            let imgKey = myClass.getStorageKeyBase();

            if (saveType == SaveTypes.Savestate)
            {
                imgKey = imgKey + '.savestate';
            }
            if (saveType == SaveTypes.Disk)
            {
                imgKey = myClass.getSavedDiskKey();
            }
            if (saveType == SaveTypes.ISO)
            {
                imgKey = imgKey + '.iso';
            }
            if (saveType == SaveTypes.BaseImage)
            {
                imgKey = imgKey + '.baseimage';
            }


            var rom = romStore.get(imgKey);
            rom.onsuccess = function (event) {
                try { db.close(); } catch (e) {}
                if (!rom.result) {
                    toastr.error('Saved data not found for ' + imgKey);
                    return;
                }
                if (saveType == SaveTypes.Savestate)
                {
                    let byteArray = rom.result; //Uint8Array
                    Module.FS.writeFile('/save/1.sav', byteArray);
                    myClass._audioNeedsResync = true;
                    Module._neil_unserialize();
                }
                if (saveType == SaveTypes.Disk)
                {
                    if (myClass.hardDiskFallbackFromFloppy)
                    {
                        let byteArray = rom.result; //Uint8Array
                        let imgName = '/' + myClass.base_name + '.img';
                        Module.FS.writeFile(imgName,byteArray);
                        myClass.sendDosCommands('imgmount c \"' + myClass.base_name + ".img\na:\n");
                    }
                    else if (!myClass.rivetsData.loggedIn)
                    {
                        let byteArray = rom.result; //Uint8Array
                        let imgName = '/' + myClass.base_name + '.img';
                        Module.FS.writeFile(imgName,byteArray);
                        console.log('loaded drive from db: ' + imgName);
                        myClass.img_loaded = true;
                        myClass.LoadEmulator();
                    }
                    else
                    {
                        //TODO - if we are logged in then this is the
                        //base image so we need to apply the diff drive
                    }
                }
                if (saveType == SaveTypes.ISO || saveType == SaveTypes.BaseImage)
                {
                    let byteArray = rom.result; //Uint8Array
                    myClass.LoadEmulator(byteArray);
                }
            };
            rom.onerror = function (event) {
                try { db.close(); } catch (e) {}
                toastr.error('error getting rom from store');
            }
        }
        request.onerror = function (ev) {
            toastr.error('error loading from db')
        }

    }

    clearHardDrive(){

        const keyBase = this.getStorageKeyBase();
        const keysToDelete = [
            keyBase + '.disk',
            keyBase + '.savestate',
            keyBase + '.pair',
            'win95.disk',
            'win95.savestate',
            'win95.pair',
        ];

        if (typeof window["indexedDB"] === "undefined"){
            console.log('indexedDB not available');
            toastr.error('IndexedDB not available');
            return;
        }
        
        var request = indexedDB.open('DOSWASMXDB');
        request.onerror = function (ev) {
            myClass.handleStorageError(ev.target.error, 'open database');
        };
        request.onsuccess = function (ev) {
            var db = ev.target.result;
            var transaction = db.transaction("DOSWASMXSTATES", "readwrite");
            const store = transaction.objectStore("DOSWASMXSTATES");
            keysToDelete.forEach(k => store.delete(k));

            transaction.oncomplete = function() {
                try { db.close(); } catch (e) {}
                toastr.success('Hard Drive & Saved State Deleted');
                $('#settingsModal').modal('hide');
                myClass.rivetsData.dblistDisks = myClass.rivetsData.dblistDisks.filter(k => !keysToDelete.includes(k));
                myClass.dblistSavestates = myClass.dblistSavestates.filter(k => !keysToDelete.includes(k));
                myClass.dbListPairs = myClass.dbListPairs.filter(k => !keysToDelete.includes(k));
                myClass.rivetsData.noLocalSave = true;
            };
            transaction.onerror = function(ev) {
                try { db.close(); } catch (e) {}
                myClass.handleStorageError(ev.target.error || transaction.error, 'delete disk');
            };
        }

    }

    WriteConfigFile()
    {
        let configString = "";

        configString += "0\r\n"; // currently not used in c++
        configString += "0\r\n"; // currently not used in c++
        configString += "0\r\n"; // currently not used in c++
        configString += "0\r\n"; // currently not used in c++
        configString += "0\r\n"; // currently not used in c++
        configString += "0\r\n"; // currently not used in c++
        configString += this.rivetsData.mobileMode ? '1\r\n' : '0\r\n';

        FS.writeFile('config.txt',configString);
    }


    clearDatabase() {

        var request = indexedDB.deleteDatabase('DOSWASMXDB');
        request.onerror = function (event) {
            console.log("Error deleting database.");
            toastr.error("Error deleting database");
        };

        request.onsuccess = function (event) {
            console.log("Database deleted successfully");
            toastr.error("Database deleted successfully");
        };

    }

    async unzipFile(arrayBuffer){

        const data = new Blob([ arrayBuffer ])
        let file = new File([data], 'win95.zip');

        document.getElementById('myProgress').innerHTML = 'Decompressing...';

        let zipReader = new zip.ZipReader(new zip.BlobReader(file));
        let entries = await zipReader.getEntries()
        let blob = await entries[0].getData(new zip.BlobWriter());
        let byteArray = new Uint8Array(await blob.arrayBuffer());
        document.getElementById('myProgress').innerHTML = 'Finished Decompressing';


        myClass.LoadEmulator(byteArray);
    }

    toggleOnscreenKeyboard(){
        Module._neil_toggle_onscreenkeyboard();
    }

    toggleFPS(){
        Module._neil_toggle_fps();
    }

    exportModal(){
        $("#exportModal").modal();
    }

    settingsModal(){

        this.rivetsData.ramTemp = this.ram;
        this.rivetsData.initialHardDriveTemp = this.initialHardDrive;
        this.rivetsData.dosVersionTemp = this.dosVersion;
        
        $("#settingsModal").modal();
    }

    settingsSubmit(){
        this.saveOptions();
        $('#settingsModal').modal('hide');
        toastr.info("Settings Saved");
    }

    importModal(importType){
        myClass.rivetsData.noCopyImport = false;
        myClass.rivetsData.changeCD = false;
        myClass.rivetsData.loadCD = false;
        myClass.rivetsData.changeFloppy = false;
        myClass.rivetsData.loadFloppy = false;
        if (importType == 'noCopy')
        {
            myClass.rivetsData.noCopyImport = true;
        }
        if (importType == 'changeCD')
        {
            myClass.rivetsData.changeCD = true;
        }
        if (importType == 'changeFloppy')
        {
            myClass.rivetsData.changeFloppy = true;
        }
        if (importType == 'loadFloppy')
        {
            myClass.rivetsData.loadFloppy = true;
        }
        if (importType == 'loadCD')
        {
            myClass.rivetsData.loadCD = true;
        }
        myClass.rivetsData.importStatus = '';
        $("#importModal").modal();
    }

    exportFiles(){
        console.log('exportFiles');
        $('#exportModal').modal('hide');
        this.exportFilesRequested = true;
        Module._neil_export_files();
    }

    saveStateLocal(){
        console.log('saveStateLocal');
        if (this.isSaving) {
            toastr.info('Save already in progress...');
            return;
        }
        this._pendingExportSaveFile = false;
        Module._neil_serialize();
    }

    loadStateLocal(){
        console.log('loadStateLocal');
        myClass.loadStateAndDiskAtomic();
    }

    /**
     * Trigger serialization and download BOTH emulator state and virtual hard drive
     * as a single portable .dws file for moving saves across machines.
     */
    exportSaveFile() {
        console.log('exportSaveFile');
        if (this.isSaving) {
            toastr.info('Save already in progress...');
            return;
        }
        this._pendingExportSaveFile = true;
        toastr.info('Preparing save file...');
        Module._neil_serialize();
    }

    downloadSaveFileBundle(stateBytes) {
        const keyBase = this.getStorageKeyBase();
        const imgPath = '/' + this.base_name + '.img';
        let diskBytes;
        try {
            diskBytes = this.readMemfsFileZeroCopy(imgPath);
        } catch (err) {
            console.error('Failed to read virtual disk for export:', imgPath, err);
            toastr.error('Could not read virtual hard drive to export save file');
            return;
        }

        const header = {
            version: SAVE_PAIR_VERSION,
            gameKey: keyBase,
            timestamp: Date.now(),
            hasState: true,
            stateSize: stateBytes.byteLength,
            diskSize: diskBytes.byteLength,
        };
        const encoder = new TextEncoder();
        const magicBytes = encoder.encode(SAVE_FILE_MAGIC); // 8 bytes
        const headerBytes = encoder.encode(JSON.stringify(header));
        const lenBuffer = new ArrayBuffer(4);
        new DataView(lenBuffer).setUint32(0, headerBytes.byteLength, true);

        // Zero-copy Blob assembly so we don't allocate a second 250–512MB buffer in RAM
        const blob = new Blob(
            [magicBytes, new Uint8Array(lenBuffer), headerBytes, stateBytes, diskBytes],
            { type: 'application/octet-stream' }
        );
        stateBytes = null;
        diskBytes = null;

        const filename = `${keyBase}-save.dws`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        // Revoke URL after the browser has started streaming the download
        setTimeout(() => {
            try { URL.revokeObjectURL(url); } catch (e) {}
        }, 10000);

        this.showToast("Save File Exported");
        toastr.success(`Exported ${filename}`);
    }

    importSaveFileBrowse() {
        const input = document.getElementById('save-file-import');
        if (input) {
            input.value = '';
            input.click();
        }
    }

    async importSaveFile(event) {
        const input = event && event.currentTarget;
        const file = input && input.files && input.files[0];
        if (!file) return;

        try {
            if (file.size < 12) {
                throw new Error('Save file is too small or corrupted.');
            }

            // Read magic (8 bytes) + header length (4 bytes LE)
            const prefixBuf = await file.slice(0, 12).arrayBuffer();
            const decoder = new TextDecoder();
            const magic = decoder.decode(new Uint8Array(prefixBuf, 0, 8));
            if (magic !== SAVE_FILE_MAGIC) {
                throw new Error('Not a valid DOS Webstation (.dws) save file.');
            }

            const headerLen = new DataView(prefixBuf).getUint32(8, true);
            if (headerLen === 0 || 12 + headerLen > file.size) {
                throw new Error('Invalid save file header length.');
            }

            const headerBuf = await file.slice(12, 12 + headerLen).arrayBuffer();
            const header = JSON.parse(decoder.decode(new Uint8Array(headerBuf)));

            if (!header || header.version !== SAVE_PAIR_VERSION || !header.hasState) {
                throw new Error('Unsupported or incomplete save file version.');
            }

            const expectedSize = 12 + headerLen + header.stateSize + header.diskSize;
            if (file.size !== expectedSize) {
                throw new Error('Save file size mismatch — file may be truncated or corrupted.');
            }

            const currentKey = this.getStorageKeyBase();
            if (header.gameKey && currentKey && header.gameKey !== currentKey && currentKey !== 'win95') {
                const proceed = window.confirm(
                    `This save file is for "${header.gameKey}", but "${currentKey}" is loaded. Load it anyway?`
                );
                if (!proceed) return;
            }

            toastr.info('Importing save file...');

            const stateOffset = 12 + headerLen;
            const diskOffset = stateOffset + header.stateSize;

            let stateBytes = new Uint8Array(await file.slice(stateOffset, diskOffset).arrayBuffer());
            let diskBytes = new Uint8Array(await file.slice(diskOffset, diskOffset + header.diskSize).arrayBuffer());

            const imgName = '/' + this.base_name + '.img';
            Module.FS.writeFile(imgName, diskBytes);
            Module.FS.writeFile('/save/1.sav', stateBytes);

            // Also persist the imported pair locally to IndexedDB for this machine
            this.saveStateAndDiskAtomic(stateBytes);

            stateBytes = null;
            diskBytes = null;

            this._audioNeedsResync = true;
            Module._neil_unserialize();
            this.showToast("Save File Loaded");
            toastr.success(`Loaded save file (${header.gameKey})`);
        } catch (err) {
            console.error('Failed to import save file:', err);
            toastr.error(err && err.message ? err.message : 'Failed to import save file.');
        } finally {
            if (input) {
                try { input.value = ''; } catch (e) {}
            }
        }
    }

    //when it returns from emscripten
    SaveStateEvent()
    {
        console.log('js savestate event');
        let compressed = this.readMemfsFileZeroCopy('/save/1.sav'); //view of Uint8Array in MEMFS
        
        if (this._pendingExportSaveFile)
        {
            this._pendingExportSaveFile = false;
            myClass.downloadSaveFileBundle(compressed);
            return;
        }

        if (!myClass.rivetsData.loggedIn)
        {
            myClass.saveStateAndDiskAtomic(compressed);
            return;
        }

        var saveMessage = "Cloud State Saved";
        
        var xhr = new XMLHttpRequest;
        xhr.open("POST", this.rivetsData.settings.CLOUDSAVEURL + "/SendStaveState?name=" + this.base_name + '.savestate.doswasmx' + 
            "&password=" + this.rivetsData.password + "&emulator=doswasmx", true);
        xhr.send(compressed);

        xhr.onreadystatechange = function() {
            try{
                if (xhr.readyState === 4) {
                    let result = xhr.response;
                    if (result=="\"Success\""){
                        myClass.noCloudSave = false;
                        toastr.info(saveMessage);
                        myClass.showToast(saveMessage);
                    }else{
                        toastr.error('Error Saving Cloud Save');
                    }
                }
            }
            catch(error){
                console.log(error);
                toastr.error('Error Loading Cloud Save');
            }
            
        }
    }

    async loadHardDriveDiffs(byteArray){

        await myClass.getSaveStates();

        let promise = new Promise(function (resolve, reject) {

            let foundCloudDrive = false;

            for(let i = 0; i < myClass.allSaveStates.length; i++)
            {
                let element = myClass.allSaveStates[i];
                if (element.Name==myClass.base_name + ".doswasmx")
                {
                    foundCloudDrive = true;
                    console.log('foundCloudDrive');
                }
            }

            // we didnt find a cloud drive
            if (!foundCloudDrive)
            {
                resolve(byteArray);
                return;
            }

            toastr.info('Found Diff Drive');

            var oReq = new XMLHttpRequest();
            oReq.open("GET", myClass.rivetsData.settings.CLOUDSAVEURL + "/LoadStaveState?name=" + myClass.base_name + '.doswasmx' +
                "&password=" + myClass.rivetsData.password, true);
            oReq.responseType = "arraybuffer";

            oReq.onload = function (oEvent) {
                var arrayBuffer = oReq.response; // Note: not oReq.responseText
                try{
                    if (arrayBuffer) {
                        var byteArray = new Uint8Array(arrayBuffer);
                        myClass.applyHardDriveDiffs(byteArray, resolve);
                    }
                    else{
                        reject();
                    }
                }
                catch(error){
                    console.log(error);
                    reject();
                }
                
            };

            oReq.send(null);

        });

        return promise;
    }

    async applyHardDriveDiffs(byteArrayDiffs, resolve){
        console.log('applyHardDriveDiffs');

        let pointer = 0;

        byteArrayDiffs = await this.decompressArrayBuffer(byteArrayDiffs.buffer);

        //start with a copy of the hold hard drive
        let newHardDrive = new Uint8Array(this.baseHardDrive);

        while(pointer < byteArrayDiffs.length)
        {
            let index = byteArrayDiffs[pointer] + (byteArrayDiffs[pointer+1]*256)
		    	 + (byteArrayDiffs[pointer+2]*256*256) + (byteArrayDiffs[pointer+3]*256*256*256);
            pointer += 4;
            
            let length = byteArrayDiffs[pointer] + (byteArrayDiffs[pointer+1]*256)
		    	 + (byteArrayDiffs[pointer+2]*256*256) + (byteArrayDiffs[pointer+3]*256*256*256);
            pointer += 4;

            //apply the diffs
            for (let i = 0; i < length; i++)
            {
                newHardDrive[index] = byteArrayDiffs[pointer];
                pointer++;
                index++;
            }
        }

        resolve(newHardDrive);
    }

    async saveHardDriveDiffs(){

        if (!this.rivetsData.loggedIn || this.rivetsData.initialInstallation)
        {
            this.showToast('Save Hard Drive Diffs Not Supported');
            return;
        }

        //pause dosbox
        Module._neil_toggle_pause();

        this.rivetsData.message += 'Calculating Diffs...';
        await new Promise(resolve => {setTimeout(resolve, 20); });

        let compareHardDrive = new Uint8Array();
        compareHardDrive = Module.FS.readFile('/' + this.base_name + '.img'); //this is a Uint8Array

        let chunkSize = 10000;
        let arrayChunks = []; //array of Uint8SubArrays each of size chunk
        
        this.diffCount = 0;
        let progressCounter = 5000000; //we update progress every 5 million
        for (let i = 0; i < this.baseHardDrive.length; i++) {
            if (this.baseHardDrive[i] != compareHardDrive[i])
            {
                let end = i + chunkSize;
                if (end >= this.baseHardDrive.length)
                {
                    end = this.baseHardDrive.length-1;
                }

                let subArray = compareHardDrive.subarray(i,end);
                arrayChunks.push(
                    {
                        index: i,
                        data: subArray
                    });

                
                i += chunkSize-1;
                this.diffCount++;

            }

            if (i > progressCounter)
            {

                let percent = Math.floor( (i / this.baseHardDrive.length)*100 );

                this.rivetsData.message = "Diffs: " + this.diffCount +
                ", <b>" + percent + "%</b>";

                await new Promise(resolve => {setTimeout(resolve, 20); });

                progressCounter += 5000000;
            }
        }

        
        this.arrayChunks = arrayChunks;
        console.log(arrayChunks);

        let finalsize = 0;

        for(let i = 0; i < arrayChunks.length; i++)
        {
            //8 bytes for the two ints representing index and length
            finalsize += 8;

            let chunk = arrayChunks[i];
            finalsize += chunk.data.length;
        }

        this.rivetsData.message = "Generating Final Array...";
        await new Promise(resolve => {setTimeout(resolve, 20); });


        let finalArray = new Uint8Array(finalsize);
        let pointer = 0;
        for(let i = 0; i < arrayChunks.length; i++)
        {
            let chunk = arrayChunks[i];
            let index = chunk.index;

            // index (little endian)
            finalArray[pointer] = index & 0xFF;
            finalArray[pointer+1] = (index >> 8) & 0xFF;
            finalArray[pointer+2] = (index >> 16) & 0xFF;
            finalArray[pointer+3] = (index >> 24) & 0xFF;

            pointer += 4;

            let length = chunk.data.length;

            // length (little endian)
            finalArray[pointer] = length & 0xFF;
            finalArray[pointer+1] = (length >> 8) & 0xFF;
            finalArray[pointer+2] = (length >> 16) & 0xFF;
            finalArray[pointer+3] = (length >> 24) & 0xFF;

            pointer += 4;

            for(let j = 0; j < chunk.data.length; j++)
            {
                finalArray[pointer] = chunk.data[j]
                pointer++;
            }
        }

        //compress drive
        finalArray = await this.compressArrayBuffer(finalArray.buffer);
        // Release diff chunk references so compareHardDrive buffer can be GC'd
        arrayChunks.length = 0;
        this.arrayChunks = null;

        console.log('diffSize: ' + finalsize + ' compressedSize: ' + finalArray.length);
        
        if (this.doIntegrityCheck)
        {
            this.rivetsData.message = 'Doing Integrity Check...';
        }
        else
        {
            Module._neil_toggle_pause();
            this.rivetsData.message = 'Sending to server...';
        }


        var saveMessage = "Saved: " + finalArray.length.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        
        var xhr = new XMLHttpRequest;
        xhr.open("POST", this.rivetsData.settings.CLOUDSAVEURL + "/SendStaveState?name=" + this.base_name + '.doswasmx' + 
            "&password=" + this.rivetsData.password + "&emulator=doswasmx", true);
        xhr.send(finalArray);

        xhr.onreadystatechange = function() {
            try{
                if (xhr.readyState === 4) {
                    let result = xhr.response;
                    if (result=="\"Success\""){
                        toastr.info(saveMessage);
                        myClass.showToast('Diffs Saved');
                        
                        if (myClass.doIntegrityCheck)
                        {
                            myClass.integrityCheck(compareHardDrive);
                        }
                        else
                        {
                            myClass.rivetsData.message = '';
                        }

                    }else{
                        toastr.error('Error Saving Cloud Save');
                    }
                }
            }
            catch(error){
                console.log(error);
                toastr.error('Error Loading Cloud Save');
            }
            
        }

    }

    async compressArrayBuffer(input) {
        //create the stream
        const cs = new CompressionStream("gzip");
        //create the writer
        const writer = cs.writable.getWriter();
        //write the buffer to the writer 
        writer.write(input);
        writer.close();
        //create the output 
        const output = [];
        const reader = cs.readable.getReader();
        let totalSize = 0;
        //go through each chunk and add it to the output
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          output.push(value);
          totalSize += value.byteLength;
        }
        const concatenated = new Uint8Array(totalSize);
        let offset = 0;
        //finally build the compressed array and return it 
        for (const array of output) {
          concatenated.set(array, offset);
          offset += array.byteLength;
        }
        console.log('compressed', concatenated);

        return concatenated;
    }

    async decompressArrayBuffer(input) {
        //create the stream
        const ds = new DecompressionStream("gzip");
        //create the writer
        const writer = ds.writable.getWriter();
        //write the buffer to the writer thus decompressing it 
        writer.write(input);
        writer.close();
        //create the output
        const output = [];
        //create the reader
        const reader = ds.readable.getReader();
        let totalSize = 0;
        //go through each chunk and add it to the output
        while (true) {
         const { value, done } = await reader.read();
         if (done) break;
         output.push(value);
         totalSize += value.byteLength;
        }
        const concatenated = new Uint8Array(totalSize);
        let offset = 0;
        //finally build the compressed array and return it 
        for (const array of output) {
         concatenated.set(array, offset);
         offset += array.byteLength;
        }

        return concatenated;
    }

    exportHardDrive(){
        let imgName = this.base_name + '.img';
        let exportName = imgName;
        if (!this.rivetsData.loggedIn)
        {
            exportName = 'hdd.img';
        }
        let filearray = Module.FS.readFile('/' + imgName);    
        var file = new File([filearray], exportName, {type: "text/plain; charset=x-user-defined"});
        saveAs(file);
    }

    importFiles(event){
        console.log('import files');

        if (!myClass.rivetsData.noCopyImport)
        {
            var rando = Math.floor(Math.random() * Math.floor(1000));
            myClass.importFolderName = 'Imp' + rando;
            Module.FS.mkdir('/' + myClass.importFolderName);
        }

        this.isSpecialHandler = false; 
        this.importedFileNames = [];
        let files = event.currentTarget.files;

        for(let i = 0; i < files.length; i++)
        {
            this.importedFileNames.push(files[i].name);
            let fileExtension = files[i].name.substr(files[i].name.lastIndexOf('.')).toLocaleLowerCase();
            if (this.specialFileHandlers.includes(fileExtension))
            {
                this.isSpecialHandler = true;
            }
        }

        myClass.processImportFiles(files, 0)
    }

    processImportFiles(files, index){
        var file = files[index];
        console.log('processing file ' + (index+1) + ' of ' + files.length, file);

        var reader = new FileReader();

        reader.onprogress = function (event) {
            let loaded = event.loaded;
            let total = event.total;

            loaded = Math.ceil(loaded / 1000000);
            total = Math.ceil(total / 1000000);

            // console.log('loaded: ' + event.loaded);
            myClass.rivetsData.importStatus = '(' + (index+1) + ' of ' + files.length + ') ' +
                file.name + ' ' + loaded + 'MB / ' + total + 'MB';
        };
        reader.onload = function (e) {
            var byteArray = new Uint8Array(this.result);

            if (myClass.rivetsData.noCopyImport || myClass.isSpecialHandler || myClass.rivetsData.changeFloppy || myClass.rivetsData.loadFloppy)
            {
                Module.FS.writeFile('/' + file.name, byteArray);
            }
            else
            {
                Module.FS.writeFile('/' + myClass.importFolderName + '/' + file.name, byteArray);
            }

            if ( (index+1)<files.length)
            {
                myClass.processImportFiles(files, index + 1);
            }
            else
            {
                $('#importModal').modal('hide');
                if (myClass.rivetsData.noCopyImport)
                {
                    Module._neil_exit_to_dos();
                }
                else if (myClass.rivetsData.changeFloppy)
                {
                    let filename = myClass.importedFileNames[0];
                    toastr.info('changing floppy ' + filename);
                    myClass.changeFloppyDisk(filename);
                }
                else if (myClass.rivetsData.loadFloppy)
                {
                    let filename = myClass.importedFileNames[0];
                    toastr.info('loading floppy ' + filename);
                    myClass.loadFloppyDisk(filename);
                }
                else if (myClass.rivetsData.changeCD)
                {
                    for(let i = 0; i < myClass.importedFileNames.length; i++)
                    {
                        let filename = myClass.importedFileNames[i];
                        if (filename.toLocaleLowerCase().endsWith('.iso') ||
                        filename.toLocaleLowerCase().endsWith('.cue'))
                        {
                            toastr.info('changing to ' + filename);
                            myClass.changeIso(filename);
                        }
                    }
                }
                else
                {
                    let importCommands = 
                        "mount e .\n" +
                        "xcopy e:\\" + myClass.importFolderName +
                        "\\*.* c:" + myClass.importFolderName  + " /I /E\n" +
                        "mount -u e\n" +
                        "boot c:\n";

                    if (myClass.isSpecialHandler)
                    {
                        importCommands = '';

                        for(let i = 0; i < myClass.importedFileNames.length; i++)
                        {
                            let filename = myClass.importedFileNames[i];
                            if (filename.toLocaleLowerCase().endsWith('.zip') ||
                                filename.toLocaleLowerCase().endsWith('.7z'))
                            {
                                //long folder names break with xcopy
                                let importFolder = myClass.sanitizeName(filename);

                                importCommands += 'mount e \"' + filename +
                                    "\"\nxcopy e:\ c:\\" + importFolder + 
                                    " /i /e\n" +
                                    'mount -u e\n';
                                myClass.winNotFoundCommands = 'cd ' + importFolder + '\n';
                            }
                            if (filename.toLocaleLowerCase().endsWith('.iso'))
                            {
                                importCommands += 
                                    'mount -u d\n' + //unmount existing iso if there is one
                                    'imgmount d \"' + filename + '\"\n'; //mount new iso
                                myClass.winNotFoundCommands = 'd:\n';
                            }
                            if (filename.toLocaleLowerCase().endsWith('.cue'))
                            {
                                importCommands += 
                                    'mount -u d\n' + //unmount existing iso if there is one
                                    'imgmount d \"' + filename + '\"\n'; //mount new iso
                                myClass.winNotFoundCommands = 'd:\n';
                            }
                            if (filename.toLocaleLowerCase().endsWith('.img'))
                            {
                                importCommands += 
                                    'mount -u c\n' + //unmount existing img if there is one
                                    'imgmount c \"' + filename + '\"\n'; //mount new iso
                            }
                        }

                        importCommands += 
                            'boot c:\n'; //boot windows
                    }

                    myClass.updateAutoexecAdditional(importCommands);
                    Module._neil_exit_to_dos();
                }
            }

        }
        reader.readAsArrayBuffer(file);
    }

    exitToDos(){
        Module._neil_exit_to_dos();
    }

    cacheIsoAndBaseImage(){

        if (!this.baseImageSaved)
        {
            //pause emulator
            Module._neil_toggle_pause();
            this.saveToDatabase(this.baseHardDrive, SaveTypes.BaseImage);
            return;
        }

        if (!this.isoSaved)
        {
            try
            {
                let bytes = Module.FS.readFile('/' + this.base_name + ".iso");
                this.saveToDatabase(bytes, SaveTypes.ISO);
                return;
            }
            catch(error){
                console.log('no iso found');
                //this means we did not have an iso                
            }
        }

        Module._neil_toggle_pause();
        
        //reset variables
        this.baseImageSaved = false;
        this.isoSaved = false;
    }

    saveCloud(){
        Module._neil_serialize();
    }

    loadCloud(){

        var oReq = new XMLHttpRequest();
        oReq.open("GET", this.rivetsData.settings.CLOUDSAVEURL + "/LoadStaveState?name=" + this.base_name + '.savestate.doswasmx' +
         "&password=" + this.rivetsData.password, true);
        oReq.responseType = "arraybuffer";

        oReq.onload = function (oEvent) {
            var arrayBuffer = oReq.response; // Note: not oReq.responseText
            try{
                if (arrayBuffer) {
                    var byteArray = new Uint8Array(arrayBuffer);
                    Module.FS.writeFile('/save/1.sav',byteArray);
                    Module._neil_unserialize();
                }
                else{
                    toastr.error('Error Loading Cloud Save');
                }
            }
            catch(error){
                console.log(error);
                toastr.error('Error Loading Cloud Save');
            }
            
        };

        oReq.send(null);
    }

    async setupLogin() {
        //prevent submit on enter 
        $('#txtPassword').bind("keypress", function (e) {
            if (e.keyCode == 13) {
                e.preventDefault();
                myClass.loginSubmit();
                return false;
            }
        });

        let pw = localStorage.getItem('doswasmx-password');
        if (pw==null)
            this.rivetsData.password = '';
        else
            this.rivetsData.password = pw;

        if (this.rivetsData.password){
            await this.loginSilent();
        }
            
    }

    loginModal(){
        $("#loginModal").modal();
        this.loginModalOpened = true;
        setTimeout(() => {
            //focus on textbox
            $("#txtPassword").focus();
        }, 500);
    }

    logout(){
        this.rivetsData.loggedIn = false;
        this.rivetsData.password = '';
        localStorage.setItem('doswasmx-password', this.rivetsData.password);
    }

    async loginSubmit(){
        $('#loginModal').modal('hide');
        this.loginModalOpened = false;
        let result = await this.loginToServer();
        if (result=='Success'){
            toastr.success('Logged In');
            localStorage.setItem('doswasmx-password', this.rivetsData.password);
            await this.getSaveStates();
            this.postLoginProcess();            
        }
        else{
            toastr.error('Login Failed');
            this.rivetsData.password = '';
            localStorage.setItem('doswasmx-password', '');
        }
    }

    async loginSilent(){
        if (!this.rivetsData.hasCloud)
            return;
        
        let result = await this.loginToServer();
        if (result=='Success'){
            await this.getSaveStates();
            this.postLoginProcess();
        }
    }

    postLoginProcess(){
        //filter by .doswasmx extension and sort by date
        this.dosSaveStates = this.allSaveStates.filter((state)=>{
            return state.Name.endsWith('.savestate.doswasmx')
        });
        this.dosSaveStates.forEach(state => {
            state.Date = this.convertCSharpDateTime(state.Date);
        });
        this.dosSaveStates.sort((a,b)=>{ return b.Date.getTime() - a.Date.getTime() });
        this.rivetsData.loggedIn = true;
    }

    convertCSharpDateTime(initialDate) {
        let dateString = initialDate;
        dateString = dateString.substring(0, dateString.indexOf('T'));
        let timeString = initialDate.substr(initialDate.indexOf("T") + 1);
        let dateComponents = dateString.split('-');
        let timeComponents = timeString.split(':');
        let myDate = null;

        myDate = new Date(parseInt(dateComponents[0]), parseInt(dateComponents[1]) - 1, parseInt(dateComponents[2]),
            parseInt(timeComponents[0]), parseInt(timeComponents[1]), parseInt(timeComponents[2]));
        return myDate;
    }

    async loginToServer(){
        let result = await $.get(this.rivetsData.settings.CLOUDSAVEURL + '/Login?password=' + this.rivetsData.password);
        console.log('login result: ' + result);
        return result;
    }

    async getSaveStates(){
        if (!this.rivetsData.loggedIn)
            return;

        let result = await $.get(this.rivetsData.settings.CLOUDSAVEURL + '/GetSaveStates?password=' + this.rivetsData.password);
        console.log('getSaveStates result: ', result);
        this.allSaveStates = result;
        result.forEach(element => {
            if (element.Name==this.base_name + ".savestate.doswasmx")
                this.noCloudSave = false;
        });
    }


    
    //USE THIS FOR DOING AN INTEGRITY CHECK ON DIFFED HARD DRIVE -
    async integrityCheck(newHardDriveBytes) {

        let finalByteArray = await this.loadHardDriveDiffs(this.baseHardDrive); //hard drive with applied diffs

        //compare bytes

        this.rivetsData.message += 'Calculating Diffs...';
        await new Promise(resolve => {setTimeout(resolve, 20); });

        let compareHardDrive = finalByteArray;

        let chunkSize = 10000;
        let arrayChunks = []; //array of Uint8SubArrays each of size chunk
        
        this.diffCount = 0;
        let progressCounter = 5000000; //we update progress every 5 million
        for (let i = 0; i < newHardDriveBytes.length; i++) {
            if (newHardDriveBytes[i] != compareHardDrive[i])
            {
                let end = i + chunkSize;
                if (end >= newHardDriveBytes.length)
                {
                    end = newHardDriveBytes.length-1;
                }

                let subArray = compareHardDrive.subarray(i,end);
                arrayChunks.push(
                    {
                        index: i,
                        data: subArray
                    });

                
                i += chunkSize;
                this.diffCount++;

            }

            if (i > progressCounter)
            {

                let percent = Math.floor( (i / newHardDriveBytes.length)*100 );

                this.rivetsData.message = "Diffs: " + this.diffCount +
                ", <b>" + percent + "%</b>";

                await new Promise(resolve => {setTimeout(resolve, 20); });

                progressCounter += 5000000;
            }
        }

        console.log(arrayChunks);

        let finalsize = 0;

        for(let i = 0; i < arrayChunks.length; i++)
        {
            //8 bytes for the two ints representing index and length
            finalsize += 8;

            let chunk = arrayChunks[i];
            finalsize += chunk.data.length;
        }

        this.rivetsData.message = "Generating Final Array Size: " + finalsize.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

        this.rivetsData.message = "Diffs: " + this.diffCount +
            " Final Array Size: " + finalsize.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
            " <b>DONE</b>";

        console.log('integrity check results', arrayChunks, this.diffCount);
        
        if (arrayChunks.length>0)
        {
            toastr.error("Failed integrity check");
        }
        else
        {
            toastr.success("Passed integrity check");
        }

        setTimeout(() => {
            myClass.rivetsData.message = '';
        }, 2000);

        Module._neil_toggle_pause();

    }

    togglePause(){
        Module._neil_toggle_pause();
    }

    updateCPU(value){
        this.rivetsData.cpu = value;
        if (value == 'auto')
        {
            this.updateCpuNeil('cycles=auto');
        }
        else if (value == 'max')
        {
            this.updateCpuNeil('cycles=max');
        }
        else
        {
            this.updateCpuNeil('cycles=fixed ' + value);
        }
    }

    sendCtrlAltDel(){
        Module._neil_send_ctrlaltdel();
    }

    toggle16BitColorFix(){
        Module._neil_toggle_16_bit_color_fix();
    }

    toggleAlwaysUseBackbuffer(){
        Module._neil_toggle_always_use_backbuffer();
    }

    toggleAutoKeybaord(){
        this.autoKeyboard = !this.autoKeyboard;

        if (this.autoKeyboard)
        {
            this.autoKeyboardTimer = this.autoKeyboardInterval;
            toastr.info('Auto Keyboard Enabled');
        }
        else
        {
            toastr.info('Auto Keyboard Disabled');
        }
    }

    //used to automate keyboard buttons on a timer (useful for certain games)
    tickAutoKeyboard(){
        this.autoKeyboardTimer--;
        if (this.autoKeyboardTimer==0)
        {
            this.showToast("Autokeyboard...")
            
            this.sendKey(48) //F12

            setTimeout(() => {
                myClass.sendKey(52); //enter
            }, 600);

            setTimeout(() => {
                myClass.sendKey(52); //enter
            }, 3000);

            this.autoKeyboardTimer = this.autoKeyboardInterval;
        }
    }

    turboSpeed()
    {
        Module._neil_turbo();
    }
    

    HandleMessage(name, props) 
	{
        // console.log('handlemessage', name, props)
		if (name=='neil-resolution-changed')
		{
            console.log('ems: received neil-resolution-changed', props)
			this.frameWidth = props.width;
			this.frameHeight = props.height;
			this.rgbaDestination = new Uint8ClampedArray(this.frameWidth * this.frameHeight * 4);
			this.rgbaDestination32 = new Uint32Array(this.rgbaDestination.buffer);
			this.imageData = new ImageData(this.rgbaDestination, this.frameWidth, this.frameHeight);
			this._cachedRgbSource = null;
			this._cachedRgbPointer = -1;
			this._cachedRgbSize = -1;
			this._cachedHeapBuffer = null;
			this.canvas.width = this.frameWidth;
			this.canvas.height = this.frameHeight;

            if (this.rivetsData.mobileMode)
            {
                this.resizeCanvas();
            }
			return;
		}
		if (name=='neil-update-frame')
		{
			if (!this.rgbaDestination32 || !this.imageData || this.isCleanedUp) {
				return;
			}
			const byteLen = this.frameWidth * this.frameHeight * 4;
			const heapBuf = Module.HEAPU8.buffer;
			if (!this._cachedRgbSource || this._cachedHeapBuffer !== heapBuf ||
				this._cachedRgbPointer !== props.pointer || this._cachedRgbSize !== byteLen)
			{
				this._cachedHeapBuffer = heapBuf;
				this._cachedRgbPointer = props.pointer;
				this._cachedRgbSize = byteLen;
				this._cachedRgbSource = new Uint32Array(heapBuf, props.pointer, this.frameWidth * this.frameHeight);
			}

			myClass.updateCanvas(this._cachedRgbSource);
			return;
		}
		// console.log(name, props);
	}

    Run()
	{
        //create some directories we will need (idempotent)
        try { Module.FS.mkdir('/uploaded'); } catch (e) {}
        try { Module.FS.mkdir('/res'); } catch (e) {}
        try { Module.FS.mkdir('/save'); } catch (e) {}

		this.initAudio();

        //canvas capture event (guarded against duplicate registration)
        if (!this.rivetsData.mobileMode && !this._canvasClickBound)
        {
            this._canvasClickBound = this.canvasClick.bind(this);
            document.getElementById('canvas').addEventListener("click", this._canvasClickBound);
        }
	}

    sleepHandler(e) {
        const data = e.data;
        if (data?.name === "ws-sync-sleep" && data.props.sessionId === "123") {
			postMessage({ name: "wc-sync-sleep", props: data.props }, "*");
        }
    };

    async UploadFiles()
	{
		// this.resizeCanvas();
		// document.getElementById('canvasDiv').style.display = 'block';
		// this.rivetsData.emulatorStarted = true;
        setTimeout(() => {
            Module.messageHandler({ data: { name: 'wc-run', props: { sessionId:'123' } } })
        }, 50);
	}

    printError(text)
	{
		console.log(text);
	}

    updateCanvas(rgbSource32)
	{
        const dst32 = this.rgbaDestination32;
        const len = dst32.length;
        for (let i = 0; i < len; i++) {
            dst32[i] = rgbSource32[i] | 0xFF000000;
        }

        myClass.ctx.putImageData(this.imageData, 0, 0);
	}

	canvasClick(){
        let isPointerCurrentlyLocked = document.pointerLockElement;
        if (!isPointerCurrentlyLocked)
            this.captureMouse();
    }

    captureMouse(){
        let canvas = document.getElementById('canvas');

        //mouse capture
        canvas.requestPointerLock = canvas.requestPointerLock ||
        canvas.mozRequestPointerLock;

        canvas.requestPointerLock()
    }

    setupInputController(){
        this.rivetsData.inputController = new InputController();
    }
}


let myClass = new MyClass();
window["myApp"] = myClass; //so that I can reference from EM_ASM

// window["Module"] = {
//     onRuntimeInitialized: myClass.initModule,
//     canvas: document.getElementById('canvas'),
//     print: (text) => myClass.processPrintStatement(text),
//     // printErr: (text) => myClass.print(text)
// }

let rando2 = Math.floor(Math.random() * 100000);
let script2 = document.createElement('script');
script2.src = 'input_controller.js?v=' + rando2;
document.getElementsByTagName('head')[0].appendChild(script2);




window.onerror = function(message) {
    console.log('window.onerror',message);
    myClass.onError(message);
}

window.onunhandledrejection = function(error) {
    console.log('window.onunhandledrejection',error);
    myClass.onError(error.reason.message);
}
  

window["Module"] = {
    onRuntimeInitialized: myClass.initModule,
    print: (text) => myClass.processPrintStatement(text),
}

//sleep module
window.addEventListener("message", myClass.sleepHandler, { passive: true });
window.addEventListener("pagehide", () => myClass.cleanup());
window.addEventListener("beforeunload", () => myClass.cleanup());