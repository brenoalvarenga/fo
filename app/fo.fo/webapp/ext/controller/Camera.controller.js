sap.ui.define([
    "sap/ui/base/Object",
    "sap/m/MessageToast",
    "sap/ui/core/Fragment"
], function(Object, MessageToast, Fragment) {
    "use strict";

    return Object.extend("fo.fo.ext.controller.Camera", {

        constructor: function(oMainController, options) {
            this._mainController = oMainController;
            this._capturedPhotos = [];
            this._options = options || {};
            this._galleryDialog = null;
            this._currentPhotoIndex = 0;
            this._photoIdCounter = 0; // Counter for generating unique IDs
        },

        onTakePicture: function() {
            // Check if camera stream exists in main controller
            if (this._mainController._cameraStream) {
                this.capturePhoto();
            } else {
                MessageToast.show("Câmera não está ativa. Por favor, permita o acesso à câmera.");
            }
        },

        capturePhoto: function() {
            // Get video element from main controller's view
            var videoElement = this._mainController.byId("videoPreview")?.getDomRef();
            
            if (!videoElement) {
                MessageToast.show("Erro: elemento de vídeo não encontrado");
                return;
            }

            // Ensure video has dimensions
            if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
                MessageToast.show("Aguarde a câmera inicializar...");
                return;
            }

            // Create canvas to capture the frame
            var canvas = document.createElement('canvas');
            canvas.width = videoElement.videoWidth;
            canvas.height = videoElement.videoHeight;
            
            var context = canvas.getContext('2d');
            context.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
            
            // Convert to Blob instead of Base64 for memory efficiency
            canvas.toBlob((blob) => {
                if (!blob) {
                    MessageToast.show("Erro ao capturar foto");
                    return;
                }
                
                // Create a blob URL for display purposes
                const blobUrl = URL.createObjectURL(blob);
                
                // Generate unique ID for this photo
                this._photoIdCounter++;
                const photoId = "photo_" + this._photoIdCounter + "_" + Date.now();
                
                // Store blob, blob URL, and unique ID
                this._capturedPhotos.push({
                    id: photoId,
                    blob: blob,
                    blobUrl: blobUrl,
                    timestamp: new Date()
                });
                
                // Update badge and button state
                this._updateBadge();
                this._updateGalleryButtonState();
                
                MessageToast.show("Foto " + this._capturedPhotos.length + " capturada com sucesso!");
                
                // Callback to parent if provided
                if (this._options.onPhotoTaken) {
                    this._options.onPhotoTaken(blob, this._capturedPhotos.length);
                }
            }, 'image/jpeg', 0.8);
        },

        _updateBadge: function() {
            var iPhotoCount = this._capturedPhotos.length;
            
            // Update galleryButton badge (if exists)
            var oGalleryButton = this._mainController.byId("galleryButton");
            if (oGalleryButton) {
                var oBadgeCustomData = oGalleryButton.getBadgeCustomData();
                if (oBadgeCustomData) {
                    if (iPhotoCount > 0) {
                        oBadgeCustomData.setValue(iPhotoCount.toString());
                        oBadgeCustomData.setVisible(true);
                    } else {
                        oBadgeCustomData.setValue("0");
                        oBadgeCustomData.setVisible(false);
                    }
                }
            }
            
            // Update footerPictureButton badge (if exists)
            var oFooterPictureButton = this._mainController.byId("footerPictureButton");
            if (oFooterPictureButton) {
                var oBadgeCustomDataFooter = oFooterPictureButton.getBadgeCustomData();
                if (oBadgeCustomDataFooter) {
                    if (iPhotoCount > 0) {
                        oBadgeCustomDataFooter.setValue(iPhotoCount.toString());
                        oBadgeCustomDataFooter.setVisible(true);
                    } else {
                        oBadgeCustomDataFooter.setValue("0");
                        oBadgeCustomDataFooter.setVisible(false);
                    }
                }
            }
        },

        _updateGalleryButtonState: function() {
            var bHasPhotos = this._capturedPhotos.length > 0;
            
            // Update galleryButton state (if exists)
            var oGalleryButton = this._mainController.byId("galleryButton");
            if (oGalleryButton) {
                oGalleryButton.setEnabled(bHasPhotos);
            }
            
            // Update footerPictureButton state (if exists)
            var oFooterPictureButton = this._mainController.byId("footerPictureButton");
            if (oFooterPictureButton) {
                oFooterPictureButton.setEnabled(bHasPhotos);
            }
        },

        onOpenGallery: function() {
            if (this._capturedPhotos.length === 0) {
                MessageToast.show("Nenhuma foto capturada ainda.");
                return;
            }
            
            if (!this._galleryDialog) {
                // Show loading indicator
                sap.ui.core.BusyIndicator.show(0);
                
                Fragment.load({
                    id: "galleryDialog",
                    name: "fo.fo.ext.fragments.PhotoGallery",
                    controller: this
                }).then((oDialog) => {
                    this._galleryDialog = oDialog;
                    this._mainController.getView().addDependent(oDialog);
                    this._currentPhotoIndex = this._capturedPhotos.length - 1;
                    
                    // Open dialog immediately (empty)
                    oDialog.open();
                    
                    // Hide loading indicator
                    sap.ui.core.BusyIndicator.hide();
                    
                    // Load photos asynchronously
                    this._loadPhotosAsync();
                    
                }).catch((error) => {
                    sap.ui.core.BusyIndicator.hide();
                    console.error("Error loading PhotoGallery fragment:", error);
                    MessageToast.show("Erro ao abrir a galeria: " + error.message);
                });
            } else {
                this._currentPhotoIndex = this._capturedPhotos.length - 1;
                this._galleryDialog.open();
                
                // Load photos asynchronously
                this._loadPhotosAsync();
            }
        },

        _loadPhotosAsync: function() {
            if (this._capturedPhotos.length === 0) {
                return;
            }
            
            var oCarousel = sap.ui.core.Fragment.byId("galleryDialog", "photoCarousel");
            if (!oCarousel) {
                console.error("Carousel not found in gallery dialog");
                return;
            }
            
            // Clear existing pages
            oCarousel.destroyPages();
            
            // Detach any existing pageChanged handlers to avoid duplicates
            oCarousel.detachPageChanged(this.onPageChanged, this);
            
            // Attach pageChanged event
            oCarousel.attachPageChanged(this.onPageChanged, this);
            
            // Set carousel to busy state
            oCarousel.setBusy(true);
            
            // Use requestAnimationFrame for better performance
            requestAnimationFrame(() => {
                this._loadPhotosInBatches(oCarousel);
            });
        },

        _loadPhotosInBatches: function(oCarousel) {
            const batchSize = 3; // Load 3 photos at a time
            let currentBatch = 0;
            const totalBatches = Math.ceil(this._capturedPhotos.length / batchSize);
            
            const loadNextBatch = () => {
                const startIndex = currentBatch * batchSize;
                const endIndex = Math.min(startIndex + batchSize, this._capturedPhotos.length);
                
                // Load photos in current batch
                for (let i = startIndex; i < endIndex; i++) {
                    this._addPhotoToCarousel(oCarousel, this._capturedPhotos[i], i);
                }
                
                currentBatch++;
                
                if (currentBatch < totalBatches) {
                    // Schedule next batch
                    setTimeout(() => {
                        loadNextBatch();
                    }, 50); // 50ms delay between batches
                } else {
                    // All photos loaded
                    oCarousel.setBusy(false);
                    
                    // Set active page to most recent photo
                    const pages = oCarousel.getPages();
                    if (pages.length > 0 && this._currentPhotoIndex >= 0 && this._currentPhotoIndex < pages.length) {
                        oCarousel.setActivePage(pages[this._currentPhotoIndex]);
                    }
                }
            };
            
            // Start loading first batch
            loadNextBatch();
        },

        _addPhotoToCarousel: function(oCarousel, photo, index) {
            // Create VBox wrapper with custom data to store photo ID
            var oVBox = new sap.m.VBox({
                width: "100%",
                height: "100%",
                alignItems: "Center",
                justifyContent: "Center",
                customData: [
                    new sap.ui.core.CustomData({
                        key: "photoId",
                        value: photo.id
                    })
                ]
            });
            
            // Attach the image content after rendering
            oVBox.addEventDelegate({
                onAfterRendering: function() {
                    var vboxDom = oVBox.getDomRef();
                    if (vboxDom) {
                        // Create photo container
                        var photoContainer = document.createElement('div');
                        photoContainer.style.width = '100%';
                        photoContainer.style.height = '100%';
                        photoContainer.style.display = 'flex';
                        photoContainer.style.alignItems = 'center';
                        photoContainer.style.justifyContent = 'center';
                        photoContainer.style.overflow = 'hidden';
                        photoContainer.style.backgroundColor = '#000';
                        
                        // Create image element using blob URL
                        var img = document.createElement('img');
                        img.src = photo.blobUrl;
                        img.style.width = '100%';
                        img.style.height = '100%';
                        img.style.objectFit = 'cover';
                        img.style.display = 'block';
                        
                        // Add loading attribute for lazy loading
                        img.loading = 'lazy';
                        
                        photoContainer.appendChild(img);
                        vboxDom.innerHTML = '';
                        vboxDom.appendChild(photoContainer);
                    }
                }
            });
            
            oCarousel.addPage(oVBox);
        },

        onPageChanged: function(oEvent) {
            var oCarousel = oEvent.getSource();
            if (!oCarousel) {
                return;
            }
            
            var sActivePage = oCarousel.getActivePage();
            var iNewIndex = oCarousel.indexOfPage(sActivePage);
            
            if (iNewIndex !== -1) {
                this._currentPhotoIndex = iNewIndex;
            }
        },

        _getCurrentPhotoId: function() {
            var oCarousel = sap.ui.core.Fragment.byId("galleryDialog", "photoCarousel");
            if (!oCarousel) {
                return null;
            }
            
            var sActivePageId = oCarousel.getActivePage();
            if (!sActivePageId) {
                return null;
            }
            
            // Get the actual page object from the ID
            var oActivePage = sap.ui.getCore().byId(sActivePageId);
            if (!oActivePage) {
                return null;
            }
            
            // Get the photo ID from the page's custom data
            var aCustomData = oActivePage.getCustomData();
            for (var i = 0; i < aCustomData.length; i++) {
                if (aCustomData[i].getKey() === "photoId") {
                    return aCustomData[i].getValue();
                }
            }
            
            return null;
        },

        onDeleteCurrentPhoto: function() {
            if (this._capturedPhotos.length === 0) {
                return;
            }
            
            // Get the photo ID from the currently active carousel page
            var photoIdToDelete = this._getCurrentPhotoId();
            
            if (!photoIdToDelete) {
                MessageToast.show("Erro: não foi possível identificar a foto");
                console.error("Could not get photo ID from carousel");
                return;
            }
            
            console.log("Deleting photo with ID:", photoIdToDelete);
            
            // Find the photo index by ID
            var indexToDelete = -1;
            var photoToDelete = null;
            
            for (var i = 0; i < this._capturedPhotos.length; i++) {
                if (this._capturedPhotos[i].id === photoIdToDelete) {
                    indexToDelete = i;
                    photoToDelete = this._capturedPhotos[i];
                    break;
                }
            }
            
            if (indexToDelete === -1) {
                MessageToast.show("Erro: foto não encontrada");
                console.error("Photo with ID", photoIdToDelete, "not found in array");
                return;
            }
            
            console.log("Found photo at index:", indexToDelete, "Total photos:", this._capturedPhotos.length);
            
            // Revoke the blob URL to free memory
            if (photoToDelete && photoToDelete.blobUrl) {
                URL.revokeObjectURL(photoToDelete.blobUrl);
            }
            
            // Remove photo from data array
            this._capturedPhotos.splice(indexToDelete, 1);
            
            // Update badge and button state after deletion
            this._updateBadge();
            this._updateGalleryButtonState();
            
            // Check if all photos were deleted
            if (this._capturedPhotos.length === 0) {
                // No more photos, close gallery
                this.onCloseGallery();
                MessageToast.show("Todas as fotos foram excluídas");
                return;
            }
            
            // Photos still remain, update the carousel
            var oCarousel = sap.ui.core.Fragment.byId("galleryDialog", "photoCarousel");
            if (!oCarousel) {
                return;
            }
            
            // Remove the page at the deleted index
            var pages = oCarousel.getPages();
            var oPageToRemove = pages[indexToDelete];
            if (oPageToRemove) {
                oCarousel.removePage(oPageToRemove);
            }
            
            // Adjust current index to stay within bounds
            if (this._currentPhotoIndex >= this._capturedPhotos.length) {
                this._currentPhotoIndex = this._capturedPhotos.length - 1;
            }
            
            // Set active page to the new current index
            var updatedPages = oCarousel.getPages();
            if (updatedPages.length > 0 && this._currentPhotoIndex >= 0 && this._currentPhotoIndex < updatedPages.length) {
                oCarousel.setActivePage(updatedPages[this._currentPhotoIndex]);
            }
            
            MessageToast.show("Foto excluída com sucesso");
        },

        onCloseGallery: function() {
            if (this._galleryDialog) {
                this._galleryDialog.close();
            }
        },

        onBackToCamera: function() {
            this.onCloseGallery();
        },

        onCloseCamera: function() {
            // Delegate to main controller
            this._mainController.onCloseCamera();
        },

        getCapturedPhotos: function() {
            return this._capturedPhotos;
        },

        clearPhotos: function() {
            // Revoke all blob URLs to free memory
            this._capturedPhotos.forEach((photo) => {
                if (photo.blobUrl) {
                    URL.revokeObjectURL(photo.blobUrl);
                }
            });
            
            this._capturedPhotos = [];
            this._photoIdCounter = 0;
            this._updateBadge();
            this._updateGalleryButtonState();
        },

        destroy: function() {
            // Clean up blob URLs when controller is destroyed
            this.clearPhotos();
            
            if (this._galleryDialog) {
                this._galleryDialog.destroy();
                this._galleryDialog = null;
            }
        }

    });
});
