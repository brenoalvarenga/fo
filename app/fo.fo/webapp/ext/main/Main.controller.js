sap.ui.define([
    "sap/fe/core/PageController",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "fo/fo/ext/controller/Camera.controller",
    "sap/ui/core/syncStyleClass"
], function (PageController, Fragment, MessageBox, MessageToast, Filter, FilterOperator, JSONModel, CameraController, syncStyleClass) {
    "use strict";

    return PageController.extend("fo.fo.ext.main.Main", {

        /**
         * Called when the controller is instantiated.
         */
        onInit: function () {
            PageController.prototype.onInit.apply(this, arguments);
            this._cameraPreview = null;
            this._cameraStream = null;
            this._selectedItems = [];
            
            // Initialize Camera controller with callbacks
            this._cameraController = new CameraController(this, {
                onPhotoTaken: this.handlePhotoTaken.bind(this),
                onOpenGallery: this.handleOpenGallery.bind(this)
            });
        },

        /**
         * Opens the CameraPreview fragment and starts the camera stream.
         */
        onOpenCamera: function () {
            var that = this;

            // If already loaded, reopen and restart stream
            if (this._cameraPreview) {
                this._cameraPreview.open();
                this._startCameraStream();
                return;
            }

            Fragment.load({
                id: this.getView().getId(),
                name: "fo.fo.ext.fragments.CameraPreview",
                controller: this._cameraController
            })
                .then(function (oDialog) {
                    that._cameraPreview = oDialog;
                    that.getView().addDependent(oDialog);
                    oDialog.open();
                    that._startCameraStream();
                })
                .catch(function (error) {
                    console.error("Error loading CameraPreview fragment:", error);
                    MessageBox.error("Erro ao abrir a câmera: " + error.message);
                });
        },

        /**
         * Starts the user camera and attaches the stream to the <video> element.
         * Uses the front (selfie) camera.
         */
        _startCameraStream: function () {
            var that = this;

            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                MessageBox.error("O seu navegador não suporta acesso à câmera.");
                return;
            }

            var videoElement = this.byId("videoPreview")?.getDomRef();
            if (!videoElement) {
                console.warn("Video element not found in fragment.");
                return;
            }

            const constraints = {
                video: {
                    facingMode: "user"
                },
                audio: false
            };

            navigator.mediaDevices.getUserMedia(constraints)
                .then(function (stream) {
                    videoElement.srcObject = stream;
                    videoElement.play();
                    that._cameraStream = stream;

                    // Force UI5 to recalc layout so preview fills full height
                    setTimeout(function () {
                        sap.ui.getCore().applyChanges();
                        window.dispatchEvent(new Event("resize"));
                    }, 500);
                })
                .catch(function (err) {
                    console.error("Erro ao acessar a câmera:", err);
                    MessageBox.error("Erro ao acessar a câmera: " + err.message);
                });
        },

        /**
         * Stops the camera stream and closes the preview dialog.
         */
        onCloseCamera: function () {
            if (this._cameraStream) {
                this._cameraStream.getTracks().forEach(function (track) {
                    track.stop();
                });
                this._cameraStream = null;
            }

            if (this._cameraPreview) {
                this._cameraPreview.close();
            }
        },

        /**
         * Callback: Handle photo taken event from Camera controller
         */
        handlePhotoTaken: function(imageData, photoCount) {
            console.log("Photo " + photoCount + " captured successfully");
        },

        /**
         * Callback: Handle gallery open event from Camera controller
         */
        handleOpenGallery: function(photos) {
            console.log("Opening gallery with " + photos.length + " photo(s)");
        },

        /**
         * Creates FO and uploads photos
         */
        onCriarFO: function() {
            var oView = this.getView();
            var that = this;
            
            var tipoFO = oView.byId("selecaoTipoDeFO").getSelectedKey();
            var tipoDocumento = oView.byId("campoTipoDocumento").getSelectedKey();
            var numero = oView.byId("campoNumero").getValue();
            var observacao = oView.byId("campoObservacao").getValue();
            
            console.log("Form data:", { tipoFO, tipoDocumento, numero, observacao });
            
            // Validate form fields
            if (!tipoFO || !tipoDocumento || !numero || !observacao) {
                MessageBox.error("Existem campos obrigatórios não preenchidos.");
                return;
            }
            
            // Check if items were selected
            if (!this._selectedItems || this._selectedItems.length === 0) {
                MessageBox.error("Busque e selecione pelo menos um item antes de criar a FO.");
                return;
            }
            
            // Check if photos were captured
            var capturedPhotos = this._cameraController ? this._cameraController.getCapturedPhotos() : [];
            
            if (capturedPhotos.length === 0) {
                MessageBox.warning("Nenhuma foto foi capturada. Deseja continuar sem foto?", {
                    actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                    onClose: function(oAction) {
                        if (oAction === MessageBox.Action.YES) {
                            that._createFOWithData(tipoFO, tipoDocumento, numero, observacao);
                        }
                    }
                });
            } else {
                this._createFOWithData(tipoFO, tipoDocumento, numero, observacao);
            }
        },

        /**
         * Creates FO with data and uploads photos if available
         */
        _createFOWithData: function(tipoFO, tipoDocumento, numero, observacao) {
            var that = this;
            var oView = this.getView();
            
            // Get the first selected item to extract header information
            var firstItem = this._selectedItems[0]._originalData;
            
            // Get current time in the correct format
            var now = new Date();
            var timeString = now.toTimeString().split(' ')[0]; // Format: "HH:MM:SS"
            
            // Build the header structure
            var oHeaderData = {
                Fonum: "",
                Fotip: tipoFO,
                Erdat: new Date().toISOString(),
                Spart: firstItem.Spart || "PA",
                Vtweg: firstItem.Vtweg || "",
                Kunnr: firstItem.Kunag || "",
                Kvgr5: firstItem.Kvgr5 || "",
                Ernam: "B.ALVARENGA",
                Atend: "B.ALVARENGA",
                Stsfo: "0",
                Orien: false,
                Fornc: "",
                Text1: observacao,
                Doknr: "",
                Fofim: false,
                Arear: "",
                Item: "",
                Foref: "",
                Linep: "",
                Deffo: "NAO CONSTATADO",
                Fastp: false,
                Erzet: timeString,
                Tpret: "3",
                Ecomm: false,
                QtdIni: "0.000",
                RessarciIni: "0.000",
                Nfe: firstItem.Nfnum || "",
                Name1: firstItem.Name1 || "",
                Regio: firstItem.Regio || "",
                Land1: firstItem.Land1 || "",
                HeaderDeepToItensDeep: []
            };
            
            // Build the items array
            this._selectedItems.forEach(function(selectedItem, index) {
                var item = selectedItem._originalData;
                var itemNumber = String(index + 1).padStart(6, '0');
                
                var oItemData = {
                    Fonum: "",
                    Vpwrk: item.Vpwrk || "",
                    Foitm718: itemNumber,
                    Name1: item.Name1 || "",
                    Kvgr5: item.Kvgr5 || "",
                    Clipai: item.Clipai || "",
                    Spart: item.Spart || "",
                    Regio: item.Regio || "",
                    Regvnd: item.Regvnd || "",
                    Vtweg: item.Vtweg || "",
                    Kunag: item.Kunag || "",
                    Vbeln718: item.Vbeln || "",
                    Land1: item.Land1 || "",
                    Setorind: item.Setorind || "",
                    VbelnVf718: item.VbelnVf || "",
                    Werks: item.Werks || "",
                    Docnum718: item.Docnum || "",
                    Erdat: item.Erdat || new Date().toISOString(),
                    Nfnum718: item.Nfnum || "",
                    Posnr718: item.Posnr718 || "",
                    Foitm: itemNumber,
                    Tdlnr718: item.Tdlnr718 || "",
                    Nfenum718: item.Nfenum718 || "",
                    Docnum: item.Docnum || "",
                    Nfnum719: item.Nfnum719 || "",
                    Matnr: item.Matnr || "",
                    VbelnVf719: item.VbelnVf719 || "",
                    Vbeln: item.Vbeln || "",
                    Nfnum: item.Nfnum || "",
                    Posnr719: item.Posnr719 || "",
                    Nftot: item.Nftot || "0.000",
                    Matnr719: item.Matnr719 || "",
                    Arktx719: item.Arktx719 || "",
                    Valre: "0.000",
                    VbelnVf: item.VbelnVf || "",
                    Kunnr719: item.Kunnr719 || "",
                    Name1719: item.Name1719 || "",
                    Waerk: item.Waerk || "",
                    Telf1719: item.Telf1719 || "",
                    Posnr: item.Posnr || "",
                    SmtpAddr719: item.SmtpAddr719 || "",
                    Qtddb: "0.000",
                    Fkimg: item.Fkimg || "0.000",
                    Regio719: item.Regio719 || "",
                    Qtddi: "0.000",
                    Land1719: item.Land1719 || "",
                    Vrkme: item.Vrkme || "",
                    Nfenum719: item.Nfenum719 || "",
                    Zmeng: item.Zmeng || "",
                    Arktx: item.Arktx || "",
                    Tdlnr: item.Tdlnr || "",
                    Qtdft: "0.000",
                    Refdo: "0.000",
                    Defdo: "0.000",
                    Nfenum: item.Nfenum || ""
                };
                
                oHeaderData.HeaderDeepToItensDeep.push(oItemData);
            });
            
            console.log("Creating FO with data:", oHeaderData);
            
            var sServiceUrl = "/service/foService/HeaderDeepSet";
            
            oView.setBusy(true);
            
            // Step 1: Create the FO
            fetch(sServiceUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(oHeaderData)
            })
            .then(function(response) {
                if (!response.ok) {
                    return response.json().then(function(errorData) {
                        throw new Error(errorData.error?.message || "Error: " + response.status);
                    });
                }
                return response.json();
            })
            .then(function(oData) {
                console.log("FO created successfully:", oData);
                
                var createdFonum = oData.Fonum || oData.d?.Fonum || "";
                
                if (!createdFonum) {
                    throw new Error("FO criada mas número não retornado");
                }
                
                // Step 2: Check if there are photos to upload
                var capturedPhotos = that._cameraController ? that._cameraController.getCapturedPhotos() : [];
                
                if (capturedPhotos.length === 0) {
                    // No photos, just show success
                    oView.setBusy(false);
                    that._showSuccessAndClear(createdFonum);
                } else {
                    // Upload photos sequentially
                    MessageToast.show("FO " + createdFonum + " criada! Enviando " + capturedPhotos.length + " foto(s)...");
                    
                    var sFoetp = tipoFO; // Use the FO type
                    
                    return that._uploadAllPhotos(capturedPhotos, createdFonum, sFoetp)
                        .then(function(results) {
                            oView.setBusy(false);
                            
                            var successful = results.filter(function(r) { return r.success; }).length;
                            var failed = results.length - successful;
                            
                            if (failed === 0) {
                                MessageBox.success(
                                    "FO criada com sucesso!\n\n" +
                                    "Número da FO: " + createdFonum + "\n" +
                                    "Fotos enviadas: " + successful + "/" + results.length,
                                    {
                                        title: "Sucesso",
                                        onClose: function() {
                                            that._clearFormAndSelections();
                                        }
                                    }
                                );
                            } else {
                                MessageBox.warning(
                                    "FO criada com sucesso!\n\n" +
                                    "Número da FO: " + createdFonum + "\n" +
                                    "Fotos enviadas: " + successful + "/" + results.length + "\n" +
                                    "Fotos falharam: " + failed,
                                    {
                                        title: "Atenção",
                                        onClose: function() {
                                            that._clearFormAndSelections();
                                        }
                                    }
                                );
                            }
                        });
                }
            })
            .catch(function(error) {
                oView.setBusy(false);
                console.error("Error creating FO:", error);
                MessageBox.error("Erro ao criar FO: " + error.message);
            });
        },

        /**
         * Shows success message and clears form
         */
        _showSuccessAndClear: function(createdFonum) {
            var that = this;
            MessageBox.success(
                "FO criada com sucesso!\n\nNúmero da FO: " + createdFonum,
                {
                    title: "Sucesso",
                    onClose: function() {
                        that._clearFormAndSelections();
                    }
                }
            );
        },

        /**
         * Clears form fields and selections
         */
        _clearFormAndSelections: function() {
            var oView = this.getView();
            
            // Clear form
            oView.byId("selecaoTipoDeFO").setSelectedKey("");
            oView.byId("campoTipoDocumento").setSelectedKey("");
            oView.byId("campoNumero").setValue("");
            oView.byId("campoObservacao").setValue("");
            
            // Clear selections
            this._selectedItems = [];
            
            // Clear photos
            if (this._cameraController) {
                this._cameraController.clearPhotos();
            }
        },

        /**
         * Converts blob to base64 data URL
         */
        _convertBlobToBase64: function(blob) {
            return new Promise(function(resolve, reject) {
                var reader = new FileReader();
                reader.onloadend = function() {
                    resolve(reader.result);
                };
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        },

        /**
         * Uploads all captured photos sequentially (one by one)
         */
        _uploadAllPhotos: function(photos, fonum, foetp) {
            var that = this;
            var results = [];
            var currentIndex = 0;
            
            var uploadNext = function() {
                if (currentIndex >= photos.length) {
                    // All photos uploaded, return results
                    return Promise.resolve(results);
                }
                
                var photo = photos[currentIndex];
                currentIndex++;
                
                // Show progress to user
                MessageToast.show("Enviando foto " + currentIndex + " de " + photos.length + "...");
                
                return that._uploadSinglePhoto(photo, fonum, foetp)
                    .then(function(result) {
                        results.push(result);
                        
                        if (result.success) {
                            console.log("Foto " + currentIndex + " enviada com sucesso");
                        } else {
                            console.error("Falha ao enviar foto " + currentIndex + ": " + result.error);
                        }
                        
                        // Upload next photo
                        return uploadNext();
                    });
            };
            
            return uploadNext();
        },

        /**
         * Uploads a single photo to the AnexosSet endpoint
         */
        _uploadSinglePhoto: function(photo, fonum, foetp) {
            var that = this;
            
            return new Promise(function(resolve) {
                try {
                    // Convert blob to base64 first
                    that._convertBlobToBase64(photo.blob).then(function(base64DataUrl) {
                        // Generate photo name: FO{YYYYMMDD}{HHMMSS}
                        var timestamp = photo.timestamp;
                        var year = timestamp.getFullYear();
                        var month = String(timestamp.getMonth() + 1).padStart(2, '0');
                        var day = String(timestamp.getDate()).padStart(2, '0');
                        var hours = String(timestamp.getHours()).padStart(2, '0');
                        var minutes = String(timestamp.getMinutes()).padStart(2, '0');
                        var seconds = String(timestamp.getSeconds()).padStart(2, '0');
                        
                        var photoName = "FO" + year + month + day + hours + minutes + seconds;
                        
                        // Remove data URL prefix to get pure base64 string
                        var base64Data = base64DataUrl.split(',')[1];
                        
                        // Prepare the payload
                        var payload = {
                            Fonum: fonum,
                            Nome: photoName,
                            Foetp: foetp,
                            Corpoanexo: base64Data
                        };
                        
                        // Make the POST request
                        var serviceUrl = "/service/foService/AnexosSet";
                        
                        fetch(serviceUrl, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify(payload)
                        })
                        .then(function(response) {
                            if (!response.ok) {
                                return response.json().then(function(errorData) {
                                    throw new Error(errorData.error?.message || "Error: " + response.status);
                                });
                            }
                            return response.json();
                        })
                        .then(function(data) {
                            console.log("Photo uploaded successfully:", photoName, data);
                            resolve({ success: true, name: photoName, data: data });
                        })
                        .catch(function(error) {
                            console.error("Error uploading photo " + photoName + ":", error);
                            resolve({ success: false, name: photoName, error: error.message });
                        });
                    }).catch(function(error) {
                        console.error("Error converting blob to base64:", error);
                        resolve({ success: false, error: "Conversion failed: " + error.message });
                    });
                    
                } catch (error) {
                    console.error("Error preparing photo upload:", error);
                    resolve({ success: false, error: error.message });
                }
            });
        },

        /**
         * Search handler for the number field
         */
        onBuscar: function() {
            var oView = this.getView();
            var that = this;
            
            var tipoDocumento = oView.byId("campoTipoDocumento").getSelectedKey();
            var numero = oView.byId("campoNumero").getValue();
            
            if (!tipoDocumento || !numero) {
                MessageBox.error("Por favor, preencha o Tipo de Documento e o Número antes de buscar.");
                return;
            }
            
            var sServiceUrl = "/service/foService/MCFichaOcorrenciaSet?$format=json&$filter=TipoDoc eq '" + tipoDocumento + "' and NumDoc eq '" + numero + "'";
            
            console.log("Executing GET on:", sServiceUrl);
            
            oView.setBusy(true);
            
            fetch(sServiceUrl)
                .then(function(response) {
                    if (!response.ok) {
                        throw new Error("HTTP error! status: " + response.status);
                    }
                    return response.json();
                })
                .then(function(oData) {
                    oView.setBusy(false);
                    
                    console.log("MCFichaOcorrenciaSet Response:", oData);
                    
                    // Get results from the value array
                    var results = oData.value || [];
                    
                    console.log("Number of results:", results.length);
                    
                    if (results.length === 0) {
                        MessageBox.information("Nenhum item encontrado para os critérios de busca.");
                        return;
                    }
                    
                    // Map the results - ENSURE ALL VALUES ARE STRINGS
                    var mappedItems = results.map(function(item, index) {
                        return {
                            _key: String(item.Vbeln || "") + "_" + String(item.Posnr || "") + "_" + index,
                            OrdemVenda: String(item.Vbeln || ""),
                            Fatura: String(item.VbelnVf || ""),
                            NumDoc: String(item.Docnum || ""),
                            Centro: String(item.Werks || ""),
                            Cliente: String(item.Clipai || item.Name1 || ""),
                            Item: String(item.Posnr || ""),
                            Material: String(item.Arktx || item.MatnrText || ""),
                            VlTotal: item.Nftot ? parseFloat(item.Nftot).toFixed(2) : "0.00",
                            // Store the complete original item for later use
                            _originalData: item
                        };
                    });
                    
                    console.log("Mapped items:", mappedItems);
                    
                    // Show the selection dialog
                    that._showItemSelectionDialog(mappedItems, tipoDocumento, numero);
                })
                .catch(function(error) {
                    oView.setBusy(false);
                    console.error("Error fetching MCFichaOcorrenciaSet:", error);
                    MessageBox.error("Erro ao buscar dados de MCFichaOcorrenciaSet: " + error.message);
                });
        },

        /**
         * Shows the item selection dialog with search results
         */
        _showItemSelectionDialog: function(items, tipoDocumento, numero) {
            console.log("_showItemSelectionDialog called with items:", items);
            
            var oView = this.getView();
            var that = this;

            // Load fragment once and cache it
            if (!this._pItemDialog) {
                this._pItemDialog = Fragment.load({
                    id: oView.getId(),
                    name: "fo.fo.ext.fragments.ItemSelection",
                    controller: this
                }).then(function(oDialog) {
                    oView.addDependent(oDialog);
                    syncStyleClass("sapUiSizeCompact", oView, oDialog);
                    return oDialog;
                });
            }

            // Use the cached fragment
            this._pItemDialog.then(function(oDialog) {
                oDialog.setMultiSelect(true);
                oDialog.setRememberSelections(true);
                
                var oModel = new JSONModel();
                oDialog.setModel(oModel);
                oModel.setData({ items: items });
                
                oDialog.data("tipoDocumento", tipoDocumento);
                oDialog.data("numero", numero);

                console.log("Dialog model updated. Item count:", items.length);
                
                oDialog.open();
            }.bind(this));
        },

        /**
         * Search/filter items in the selection dialog
         */
        onSearchItems: function(oEvent) {
            var sValue = oEvent.getParameter("value");
            var oBinding = oEvent.getSource().getBinding("items");
            
            if (!oBinding) {
                return;
            }

            if (!sValue) {
                oBinding.filter([]);
                return;
            }

            var aFilters = [
                new Filter("OrdemVenda", FilterOperator.Contains, sValue),
                new Filter("Fatura", FilterOperator.Contains, sValue),
                new Filter("NumDoc", FilterOperator.Contains, sValue),
                new Filter("Cliente", FilterOperator.Contains, sValue),
                new Filter("Material", FilterOperator.Contains, sValue)
            ];

            var oFilter = new Filter({
                filters: aFilters,
                and: false
            });

            oBinding.filter([oFilter]);
        },

        /**
         * Handle item selection confirmation
         */
        onConfirmItemSelection: function(oEvent) {
            var oBinding = oEvent.getSource().getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }

            var aContexts = oEvent.getParameter("selectedContexts");
            
            if (!aContexts || aContexts.length === 0) {
                MessageToast.show("Nenhum item selecionado.");
                return;
            }

            var aSelectedData = aContexts.map(function(oContext) {
                return oContext.getObject();
            });

            console.log("Selected items:", aSelectedData);

            var sMessage = aSelectedData.length === 1 
                ? "Item selecionado: " + aSelectedData[0].OrdemVenda
                : aSelectedData.length + " itens selecionados";
            
            MessageToast.show(sMessage);
            
            this._selectedItems = aSelectedData;
        },

        /**
         * Handle item selection cancellation
         */
        onCancelItemSelection: function(oEvent) {
            var oBinding = oEvent.getSource().getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
            console.log("Item selection cancelled");
        },

        /**
         * Opens the photo gallery from footer button
         */
        onFooterPicture: function() {
            if (this._cameraController) {
                this._cameraController.onOpenGallery();
            } else {
                MessageToast.show("Controlador da câmera não está disponível.");
            }
        },

        /**
         * Opens camera from footer button
         */
        onFooterCamera: function() {
            this.onOpenCamera();
        },

        /**
         * Cleanup on exit
         */
        onExit: function () {
            if (this._cameraStream) {
                this._cameraStream.getTracks().forEach(function (track) {
                    track.stop();
                });
            }
            this._cameraStream = null;
            this._cameraPreview = null;
            this._cameraController = null;
        }
    });
});